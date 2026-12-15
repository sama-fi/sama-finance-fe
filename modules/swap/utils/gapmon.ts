/** One Jupiter mainnet quote compared with the CoinGecko reference price, written by `scripts/gapmon.mjs`. */
export type GapRow = {
  from: string;
  to: string;
  usd: number;
  cost_bps: number | null;
  price_impact_pct: number | null;
  route: string | null;
};

export type GapSnapshot = {
  fetched_at: number;
  method: string;
  sizes_usd: number[];
  measured: number;
  attempted: number;
  median_cost_bps: number | null;
  rows: GapRow[];
};

export type GapReading = {
  /** What Jupiter cost against the reference price, in basis points. Negative means Jupiter beat the reference. */
  bps: number;
  /** Trade sizes (USD) that were actually quoted and bound this reading. */
  lowUsd: number;
  highUsd: number;
  fetchedAt: number;
};

export type PlanGap = {
  /** Orders that have a Gap Monitor reading, and how many orders the plan has. */
  covered: number;
  total: number;
  /** Jupiter's measured cost for the covered orders, in USD (only positive costs count: SAMA never charges more). */
  costUsd: number;
};

/** What the covered orders of a rebalance plan would have cost on Jupiter at the measured gaps. Uncovered orders add nothing. */
export function planGap(
  snap: GapSnapshot | undefined,
  orders: Array<{ from: string; to: string; usd: number }>,
): PlanGap {
  let covered = 0;
  let costUsd = 0;
  for (const o of orders) {
    const g = gapFor(snap, o.from, o.to, o.usd);
    if (!g) continue;
    covered++;
    if (g.bps > 0) costUsd += (o.usd * g.bps) / 1e4;
  }
  return { covered, total: orders.length, costUsd };
}

/**
 * Cost of the pair on Jupiter for a trade of `usd`, interpolated between the two measured sizes and held flat outside
 * them. Returns null when the pair was not measured, so the UI shows "Not measured" instead of an invented figure.
 * The pair is looked up in either direction: only one direction is quoted.
 */
export function gapFor(
  snap: GapSnapshot | undefined,
  from: string,
  to: string,
  usd: number,
): GapReading | null {
  if (!snap || !(usd > 0)) return null;
  const rows = snap.rows.filter(
    (r) => r.cost_bps !== null && ((r.from === from && r.to === to) || (r.from === to && r.to === from)),
  );
  if (!rows.length) return null;
  const pts = rows.map((r) => ({ usd: r.usd, bps: r.cost_bps as number })).sort((a, b) => a.usd - b.usd);
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  if (usd <= first.usd)
    return { bps: first.bps, lowUsd: first.usd, highUsd: first.usd, fetchedAt: snap.fetched_at };
  if (usd >= last.usd)
    return { bps: last.bps, lowUsd: last.usd, highUsd: last.usd, fetchedAt: snap.fetched_at };
  for (let i = 1; i < pts.length; i++) {
    const lo = pts[i - 1]!;
    const hi = pts[i]!;
    if (usd <= hi.usd) {
      const t = (Math.log(usd) - Math.log(lo.usd)) / (Math.log(hi.usd) - Math.log(lo.usd));
      return {
        bps: lo.bps + (hi.bps - lo.bps) * t,
        lowUsd: lo.usd,
        highUsd: hi.usd,
        fetchedAt: snap.fetched_at,
      };
    }
  }
  return null;
}
