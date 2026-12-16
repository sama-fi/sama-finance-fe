/** Devnet benchmark only. The manifest lists the fee per stock/USDC pool. */
export type PoolManifest = {
  cluster: string;
  quote: string;
  fee_bps: number;
  pools: Record<string, { pool: string; mint: string }>;
};

export function feeSavings(
  manifest: PoolManifest | undefined,
  assets: Record<string, { mint: string }>,
  a: string,
  b: string,
  matchedUsd: number,
): number | null {
  if (!Number.isFinite(matchedUsd) || matchedUsd < 0 || a === b) return null;
  if (matchedUsd === 0) return 0;
  if (
    !manifest ||
    manifest.cluster !== "devnet" ||
    !manifest.quote ||
    manifest.quote !== assets.USDC?.mint ||
    !Number.isFinite(manifest.fee_bps) ||
    manifest.fee_bps < 0 ||
    manifest.fee_bps >= 10_000
  )
    return null;
  const stocks = [a, b].filter((symbol) => symbol !== "USDC");
  for (const symbol of stocks) {
    const pool = manifest.pools?.[symbol];
    if (!pool?.pool || !pool.mint || pool.mint !== assets[symbol]?.mint) return null;
  }
  // Stock-to-stock swaps cross two pools. The second fee applies to the net output.
  return matchedUsd * (1 - (1 - manifest.fee_bps / 10_000) ** stocks.length);
}
