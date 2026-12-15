import { onGet } from "@/services/api";
import type { LiveAsset } from "@/modules/assets/types/asset";
import { address } from "@solana/kit";
import { NO_SOL } from "@/lib/tx-error";
import { buildOrderTx, confirm, findAta, rpc, toAtoms } from "./build";
import { getWindow, postUserOrder } from "./bot-api";

export type PlaceDeps = {
  address: string;
  signAndSend: (tx: Uint8Array) => Promise<string>;
  bySymbol: Record<string, LiveAsset>;
  onStatus?: (text: string) => void;
};

export type PlacedOrder = {
  program: string;
  batch: string;
  owner: string;
  sellAtoms: string;
  minAtoms: string;
  sellMint: string;
  buyMint: string;
  buyDecimals: number;
  usd?: number;
  order: string;
  signature: string;
  round: number;
  closesAtSec: number;
  from: string;
  to: string;
  amount: number;
  minReceive: number;
  matcherPending?: boolean;
};

import { orderLimitUsd } from "@/modules/order/utils/limits";

let programId: string | null = null;
async function getProgramId(): Promise<string> {
  if (!programId) programId = (await onGet<{ program_id: string }>("/config")).data.program_id;
  return programId;
}

/** Waits for an open round with at least 14 s left, so the order, the counter side and the seal all fit inside it. */
async function openRound(deps: PlaceDeps) {
  const t0 = Date.now();
  for (;;) {
    const w = await getWindow();
    if (w.paused) throw new Error("SAMA is paused right now.");
    if (w.open && w.closes_in_s >= 14 && w.batch_no != null) {
      return { number: w.batch_no, closesAtSec: Math.floor(Date.now() / 1000) + w.closes_in_s };
    }
    if (Date.now() - t0 > 120_000) throw new Error("No round opened in time. Try again.");
    deps.onStatus?.(
      w.phase === "open" ? "Waiting for the next round…" : "Round is settling. Next one opens shortly…",
    );
    await new Promise((r) => setTimeout(r, 2500));
  }
}

/** Whether the order account exists on chain, checked for a few seconds because the node may be a moment behind. */
async function orderOnChain(order: string): Promise<boolean> {
  for (let i = 0; i < 8; i++) {
    try {
      const r = await rpc.getAccountInfo(address(order), { encoding: "base64", commitment: "confirmed" }).send();
      if (r.value) return true;
    } catch {
      /* try again */
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

/** An order creates its own accounts (rent) and pays a fee, so check the wallet holds enough SOL before asking it to sign. */
const MIN_FEE_LAMPORTS = 10_000_000n;
async function requireFeeSol(owner: string): Promise<void> {
  const have = await rpc
    .getBalance(address(owner))
    .send()
    .then(
      (r) => r.value,
      () => null,
    );
  if (have != null && have < MIN_FEE_LAMPORTS) throw new Error(NO_SOL);
}

/** Places one real order on the SAMA program: wait for a round, one wallet signature, confirm, then hand the sealed details to the matcher. */
export async function placeOrder(
  deps: PlaceDeps,
  o: { from: string; to: string; amount: number; minReceive: number; usd?: number },
): Promise<PlacedOrder> {
  const sell = deps.bySymbol[o.from],
    buy = deps.bySymbol[o.to];
  if (!sell || !buy) throw new Error("Unknown token.");
  const w0 = await getWindow();
  if (!w0.tradable.includes(sell.symbol) || !buy.symbol || !w0.tradable.includes(buy.symbol))
    throw new Error(
      `${!w0.tradable.includes(sell.symbol) ? sell.label : buy.label} is not enabled for trading yet.`,
    );
  await requireFeeSol(deps.address);
  // The program rejects an order bigger than the token account's balance (NotApproved), so check first.
  const sellAta = await findAta(deps.address, sell);
  const balRes = await rpc
    .getTokenAccountBalance(sellAta)
    .send()
    .then(
      (r) => r.value,
      () => null,
    );
  const bal = Number(balRes?.uiAmountString ?? 0);
  if (bal <= 0) throw new Error(`You have no ${sell.label} in this wallet to sell.`);
  if (o.amount > bal + 1e-12) throw new Error("Sell balance changed. Review the amount again.");
  // The program checks atoms, not the on-screen amount: never ask to sell more atoms than the token account holds.
  // Stocks carry a "scaled UI amount": the on-screen balance is the raw balance times a multiplier (MSFTx is about 1.006),
  // so raw atoms = screen amount / multiplier. Treating the screen amount as atoms asks for more than the account holds.
  const rawBal = balRes?.amount ? BigInt(balRes.amount) : null;
  const multiplier = rawBal && rawBal > 0n && bal > 0 ? bal / (Number(rawBal) / 10 ** sell.decimals) : 1;
  let sellAtoms = toAtoms(o.amount / (multiplier > 0 ? multiplier : 1), sell.decimals);
  if (rawBal != null && sellAtoms > rawBal) sellAtoms = rawBal;
  if (sellAtoms <= 0n || toAtoms(o.minReceive, buy.decimals) <= 0n)
    throw new Error("The amount is too small for this pair.");
  const [pid, round] = await Promise.all([getProgramId(), openRound(deps)]);
  if (o.usd) {
    const cap = await orderLimitUsd(pid);
    if (o.usd > cap)
      throw new Error(
        `This order is about $${Math.round(o.usd).toLocaleString("en-US")}, above the $${cap.toLocaleString("en-US")} limit per order, so it could not be matched. Use a smaller amount.`,
      );
  }
  deps.onStatus?.("Confirm in your wallet…");
  const built = await buildOrderTx({
    programId: pid,
    owner: deps.address,
    sell,
    buy,
    sellAmount: o.amount,
    sellAtoms,
    minReceive: o.minReceive,
    batchNo: round.number,
    expiresAtSec: Math.floor(Date.now() / 1000) + 1800,
  });
  let signature: string;
  try {
    signature = await deps.signAndSend(built.tx);
  } catch (e) {
    // The wallet service can report a failure for a transaction that did land (its own RPC timing out or lagging). The order
    // account is known before sending, so if it exists on chain the order is placed and must not be sent a second time.
    const text = String((e as Error)?.message ?? e);
    if (/reject|cancel|denied|declined|closed/i.test(text) || !(await orderOnChain(built.order))) throw e;
    console.warn("[order] the wallet reported an error but the order is on chain; continuing", e);
    signature = "";
  }
  deps.onStatus?.("Order sent. Confirming on Solana…");
  try {
    if (signature) await confirm(signature);
  } catch (e) {
    // The wallet already sent it, so "nothing was traded" would be a guess. Say what is known and where to look.
    if ((e as { txErr?: unknown } | null)?.txErr != null) throw e;
    throw Object.assign(
      new Error("Your order was sent but not confirmed yet. Check Activity in a minute before trying again."),
      { cause: e, signature },
    );
  }
  deps.onStatus?.("Matching your order…");
  const placed = {
    program: pid,
    batch: built.batch,
    owner: deps.address,
    sellAtoms: String(built.sellAtoms),
    minAtoms: String(built.minReceiveAtoms),
    sellMint: sell.mint,
    buyMint: buy.mint,
    buyDecimals: buy.decimals,
    order: built.order,
    signature,
    from: o.from,
    to: o.to,
    amount: o.amount,
    minReceive: o.minReceive,
  };
  try {
    const body = {
      owner: deps.address,
      order: built.order,
      nonce: String(built.nonce),
      sell_mint: sell.mint,
      buy_mint: buy.mint,
      sell_amount: String(built.sellAtoms),
      min_receive: String(built.minReceiveAtoms),
      salt: built.salt,
    };
    // The matcher only takes an order while its round is open, so a network blip is retried quickly, a few times,
    // and only for failures that can pass (not for an answer like "wrong round" or "price moved").
    let reply: Awaited<ReturnType<typeof postUserOrder>> | undefined;
    for (let attempt = 0; ; attempt++) {
      try {
        reply = await postUserOrder(body);
        break;
      } catch (e) {
        const transient = e instanceof TypeError || /fetch|network|timed? ?out|abort|50[234]|429|restarting/i.test(String((e as Error)?.message ?? e));
        if (!transient || attempt >= 3 || Date.now() / 1000 >= round.closesAtSec - 3) throw e;
        await new Promise((r) => setTimeout(r, 1200));
      }
    }
    return {
      ...placed,
      round: round.number,
      closesAtSec: round.closesAtSec,
      matcherPending: reply.round !== round.number,
    };
  } catch {
    // A missing matcher response cannot undo a confirmed Solana order.
    return { ...placed, round: round.number, closesAtSec: round.closesAtSec, matcherPending: true };
  }
}
