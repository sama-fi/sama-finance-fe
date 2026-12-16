/**
 * Devnet leftover route: a swap through the asset's own Meteora DAMM v2 pool (pool-vs-USDC). A stock-to-stock swap is two hops
 * through USDC in one transaction. The transaction is built here in the browser and signed by the person's own wallet.
 * Self-contained on purpose (npm imports only) so the same code runs in the browser and in the Node test.
 */
import type { PublicKey } from "@solana/web3.js";

export type PoolAsset = {
  symbol: string;
  mint: string;
  decimals: number;
  tokenProgram: "token" | "token-2022";
  pool?: string;
  calibrated?: boolean;
};
export type PoolHop = {
  stock: PoolAsset;
  inIsUsdc: boolean;
  inAtoms: bigint;
  outAtoms: bigint;
  minOutAtoms: bigint;
  feeAtoms: bigint;
  impactPct: number;
};
export type PoolPlan = {
  from: PoolAsset;
  to: PoolAsset;
  usdc: PoolAsset;
  hops: PoolHop[];
  outAtoms: bigint;
  minOutAtoms: bigint;
  slippageBps: number;
};

export class RouteError extends Error {}

async function libs() {
  const [{ CpAmm }, web3, spl, { default: BN }] = await Promise.all([
    import("@meteora-ag/cp-amm-sdk"),
    import("@solana/web3.js"),
    import("@solana/spl-token"),
    import("bn.js"),
  ]);
  return { CpAmm, web3, spl, BN };
}

/** Quotes every hop from the pools' on-chain state. Each hop after the first starts from the previous hop's guaranteed minimum. */
export async function planPoolRoute(
  rpcUrl: string,
  from: PoolAsset,
  to: PoolAsset,
  usdc: PoolAsset,
  atoms: bigint,
  slippageBps = 100,
): Promise<PoolPlan> {
  if (from.symbol === to.symbol) throw new RouteError("Pick two different assets.");
  if (atoms <= 0n) throw new RouteError("Nothing to swap.");
  const { CpAmm, web3, BN } = await libs();
  const conn = new web3.Connection(rpcUrl, "confirmed");
  const cp = new CpAmm(conn);
  const usdcKey = new web3.PublicKey(usdc.mint);
  const slot = await conn.getSlot();
  const now = Math.floor(Date.now() / 1000);

  async function hop(stock: PoolAsset, inIsUsdc: boolean, inAtoms: bigint): Promise<PoolHop> {
    if (!stock.pool) throw new RouteError(`${stock.symbol} has no pool yet.`);
    const state = await cp.fetchPoolState(new web3.PublicKey(stock.pool));
    const dec = (m: PublicKey) => (m.equals(usdcKey) ? usdc.decimals : stock.decimals);
    const q = cp.getQuote({
      inAmount: new BN(inAtoms.toString()),
      inputTokenMint: new web3.PublicKey(inIsUsdc ? usdc.mint : stock.mint),
      slippage: slippageBps,
      poolState: state,
      currentTime: now,
      currentSlot: slot,
      tokenADecimal: dec(state.tokenAMint),
      tokenBDecimal: dec(state.tokenBMint),
    });
    return {
      stock,
      inIsUsdc,
      inAtoms,
      outAtoms: BigInt(q.swapOutAmount.toString()),
      minOutAtoms: BigInt(q.minSwapOutAmount.toString()),
      feeAtoms: BigInt(q.totalFee.toString()),
      impactPct: Number(q.priceImpact),
    };
  }

  const hops: PoolHop[] = [];
  if (from.symbol !== usdc.symbol) hops.push(await hop(from, false, atoms));
  if (to.symbol !== usdc.symbol) hops.push(await hop(to, true, hops.length ? hops[0]!.minOutAtoms : atoms));
  const last = hops[hops.length - 1]!;
  return { from, to, usdc, hops, outAtoms: last.outAtoms, minOutAtoms: last.minOutAtoms, slippageBps };
}

/** Unsigned legacy transaction bytes with `owner` as fee payer. Token accounts are created if missing. */
export async function buildPoolTx(rpcUrl: string, owner: string, plan: PoolPlan): Promise<Uint8Array> {
  const { CpAmm, web3, spl, BN } = await libs();
  const conn = new web3.Connection(rpcUrl, "confirmed");
  const cp = new CpAmm(conn);
  const ownerKey = new web3.PublicKey(owner);
  const progOf = (a: PoolAsset) =>
    a.tokenProgram === "token-2022" ? spl.TOKEN_2022_PROGRAM_ID : spl.TOKEN_PROGRAM_ID;
  const usdcKey = new web3.PublicKey(plan.usdc.mint);
  const ixs: import("@solana/web3.js").TransactionInstruction[] = [
    web3.ComputeBudgetProgram.setComputeUnitLimit({ units: 120_000 + 200_000 * plan.hops.length }),
  ];
  for (const a of new Set([plan.from, plan.to, ...(plan.hops.length === 2 ? [plan.usdc] : [])])) {
    const mint = new web3.PublicKey(a.mint);
    ixs.push(
      spl.createAssociatedTokenAccountIdempotentInstruction(
        ownerKey,
        spl.getAssociatedTokenAddressSync(mint, ownerKey, false, progOf(a)),
        ownerKey,
        mint,
        progOf(a),
      ),
    );
  }
  for (const h of plan.hops) {
    const state = await cp.fetchPoolState(new web3.PublicKey(h.stock.pool!));
    const progFor = (m: PublicKey) => (m.equals(usdcKey) ? progOf(plan.usdc) : progOf(h.stock));
    const inMint = new web3.PublicKey(h.inIsUsdc ? plan.usdc.mint : h.stock.mint),
      outMint = new web3.PublicKey(h.inIsUsdc ? h.stock.mint : plan.usdc.mint);
    const tx = await cp.swap({
      payer: ownerKey,
      pool: new web3.PublicKey(h.stock.pool!),
      inputTokenMint: inMint,
      outputTokenMint: outMint,
      amountIn: new BN(h.inAtoms.toString()),
      minimumAmountOut: new BN(h.minOutAtoms.toString()),
      tokenAMint: state.tokenAMint,
      tokenBMint: state.tokenBMint,
      tokenAVault: state.tokenAVault,
      tokenBVault: state.tokenBVault,
      tokenAProgram: progFor(state.tokenAMint),
      tokenBProgram: progFor(state.tokenBMint),
      referralTokenAccount: null,
    });
    ixs.push(...tx.instructions);
  }
  const tx = new web3.Transaction().add(...ixs);
  tx.feePayer = ownerKey;
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  return tx.serialize({ requireAllSignatures: false, verifySignatures: false });
}
