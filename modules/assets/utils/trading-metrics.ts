import type { IdxVolume } from "../../indexer/types/indexer";

export function tradingMetrics(data?: IdxVolume) {
  const orders = new Map(data?.orders?.map((o) => [o.mint, o]));
  const settled = new Map(data?.items.map((v) => [v.mint, v]));
  return (mint: string) => {
    const order = orders.get(mint);
    const row = settled.get(mint);
    const matched24h = order?.matched_usd ?? row?.volume_usd ?? 0;
    const submitted24h = order?.submitted_usd;
    // Older indexers only report settled legs. Never divide those by themselves.
    return {
      matched24h,
      submitted24h,
      volume24h: submitted24h ?? matched24h,
      fills24h: data ? (order?.fills ?? row?.fills ?? 0) : undefined,
    };
  };
}

export function matchShare({ submitted24h, matched24h }: { submitted24h?: number; matched24h: number }) {
  if (
    !submitted24h ||
    !Number.isFinite(submitted24h) ||
    !Number.isFinite(matched24h) ||
    matched24h < 0 ||
    matched24h > submitted24h
  )
    return null;
  const pct = (matched24h * 100) / submitted24h;
  if (matched24h < submitted24h && pct >= 99.95) return ">99.9%";
  return pct > 0 && pct < 0.05 ? "<0.1%" : pct.toFixed(1) + "%";
}
