import { env } from "@/lib/env";
import { rpc } from "@/modules/order/utils/build";
import {
  buildPoolTx,
  planPoolRoute,
  RouteError,
  type PoolAsset,
  type PoolPlan,
} from "@/modules/route/utils/pool-route";

/**
 * Swapping what an order left over. SAMA never moves a wallet's funds on its own, so this is a normal swap the person signs.
 * Devnet: through the asset's own Meteora pool, built in the browser from the pool's on-chain state.
 * Mainnet: through Jupiter, which already routes these assets.
 */
export type RouteAsset = {
  symbol: string;
  mint: string;
  decimals: number;
  tokenProgram: "token" | "token-2022";
};
export type Venue = "meteora" | "jupiter";
export type RouteQuote = {
  venue: Venue;
  inAtoms: string;
  outAtoms: string;
  minOutAtoms: string;
  hops: number;
  /** Symbols swapped through, in order, for example ["NVDAX", "USDC", "TSLAX"]. */
  path: string[];
  /** Price impact from the venue's own quote, in percent. */
  impactPct: number | null;
  /** False when the pool's depth is SAMA's own choice and not copied from a real market. */
  depthIsMeasured: boolean;
};
export type BuiltRoute = RouteQuote & { tx: Uint8Array };

const JUP = "https://lite-api.jup.ag/swap/v1";
export const venueNow = (): Venue => (env.cluster === "devnet" ? "meteora" : "jupiter");

type PoolsFile = { quote: string; pools: Record<string, { pool: string; calibrated: boolean }> };
let poolsFile: Promise<PoolsFile> | null = null;
const loadPools = () =>
  (poolsFile ??= fetch("/data/pools.json").then((r) => {
    if (!r.ok) throw new RouteError("Pool list is unavailable.");
    return r.json() as Promise<PoolsFile>;
  }));

const toBase64 = (u: Uint8Array) => btoa(Array.from(u, (b) => String.fromCharCode(b)).join(""));
const fromBase64 = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const withPool = async (a: RouteAsset): Promise<PoolAsset> => {
  const f = await loadPools();
  const p = f.pools[a.symbol];
  return { ...a, pool: p?.pool, calibrated: p?.calibrated };
};

function fromPlan(plan: PoolPlan): RouteQuote {
  return {
    venue: "meteora",
    inAtoms: plan.hops[0]!.inAtoms.toString(),
    outAtoms: plan.outAtoms.toString(),
    minOutAtoms: plan.minOutAtoms.toString(),
    hops: plan.hops.length,
    path:
      plan.hops.length === 2
        ? [plan.from.symbol, plan.usdc.symbol, plan.to.symbol]
        : [plan.from.symbol, plan.to.symbol],
    impactPct: plan.hops.reduce((s, h) => s + h.impactPct, 0),
    depthIsMeasured: plan.hops.every((h) => h.stock.calibrated !== false),
  };
}

async function poolPlan(
  from: RouteAsset,
  to: RouteAsset,
  usdc: RouteAsset,
  atoms: string,
  slippageBps: number,
) {
  return planPoolRoute(
    env.rpcUrl,
    await withPool(from),
    await withPool(to),
    usdc,
    BigInt(atoms),
    slippageBps,
  );
}

async function jupQuote(
  from: RouteAsset,
  to: RouteAsset,
  atoms: string,
  slippageBps: number,
  signal?: AbortSignal,
) {
  const q = new URLSearchParams({
    inputMint: from.mint,
    outputMint: to.mint,
    amount: atoms,
    slippageBps: String(slippageBps),
  });
  const res = await fetch(`${JUP}/quote?${q}`, { signal });
  const j = (await res.json().catch(() => ({}))) as Record<string, unknown> & {
    outAmount?: string;
    otherAmountThreshold?: string;
    priceImpactPct?: string;
    routePlan?: unknown[];
    error?: string;
  };
  if (
    !res.ok ||
    !j.outAmount ||
    !j.otherAmountThreshold ||
    j.inputMint !== from.mint ||
    j.outputMint !== to.mint ||
    j.inAmount !== atoms ||
    j.swapMode !== "ExactIn"
  )
    throw new RouteError(j.error ?? "Jupiter has no route for this swap right now.");
  const quote: RouteQuote = {
    venue: "jupiter",
    inAtoms: atoms,
    outAtoms: j.outAmount,
    minOutAtoms: j.otherAmountThreshold,
    hops: j.routePlan?.length ?? 1,
    path: [from.symbol, to.symbol],
    impactPct: Number(j.priceImpactPct ?? 0) * 100,
    depthIsMeasured: true,
  };
  return { quote, raw: j };
}

export async function quoteRoute(
  from: RouteAsset,
  to: RouteAsset,
  usdc: RouteAsset,
  atoms: string,
  slippageBps = 100,
  signal?: AbortSignal,
): Promise<RouteQuote> {
  if (venueNow() === "meteora") return fromPlan(await poolPlan(from, to, usdc, atoms, slippageBps));
  return (await jupQuote(from, to, atoms, slippageBps, signal)).quote;
}

/** The unsigned swap transaction for `owner`. The wallet signs and sends it. */
export async function buildRoute(
  owner: string,
  from: RouteAsset,
  to: RouteAsset,
  usdc: RouteAsset,
  atoms: string,
  slippageBps = 100,
): Promise<BuiltRoute> {
  if (venueNow() === "meteora") {
    const plan = await poolPlan(from, to, usdc, atoms, slippageBps);
    return { ...fromPlan(plan), tx: await buildPoolTx(env.rpcUrl, owner, plan) };
  }
  const { quote, raw } = await jupQuote(from, to, atoms, slippageBps);
  const res = await fetch(`${JUP}/swap`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ quoteResponse: raw, userPublicKey: owner, wrapAndUnwrapSol: false }),
  });
  const j = (await res.json().catch(() => ({}))) as { swapTransaction?: string; error?: string };
  if (!res.ok || !j.swapTransaction) throw new RouteError(j.error ?? "Jupiter could not build this swap.");
  return { ...quote, tx: fromBase64(j.swapTransaction) };
}

/**
 * Asks the chain why a swap would fail. The wallet only reports "simulation failed"; running the same transaction through the
 * RPC returns the program's own error and logs, which `describeTxError` turns into a real reason.
 * Resolves to null when the transaction simulates fine (so the failure was in signing or sending).
 */
export async function simulateFailure(
  tx: Uint8Array,
): Promise<{ context: { logs: string[]; err: unknown } } | null> {
  try {
    const res = await rpc
      .simulateTransaction(toBase64(tx) as never, {
        encoding: "base64",
        sigVerify: false,
        replaceRecentBlockhash: true,
      })
      .send();
    return res.value.err
      ? { context: { logs: (res.value.logs as string[] | null) ?? [], err: res.value.err } }
      : null;
  } catch {
    return null;
  }
}
