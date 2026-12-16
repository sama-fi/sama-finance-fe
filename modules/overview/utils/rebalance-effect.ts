/**
 * How much richer (or poorer) a wallet is today than if it had never traded: the value today of everything it received
 * minus the value today of everything it gave up, over its settled swaps. It measures price moves since each swap and is
 * not a promise, so it can be negative. A pair with an asset that has no current price is left out of the effect and counted.
 */
export type Pair = {
  a: string;
  b: string;
  /** Amount of `a` given up, in UI units. */ qty: number;
  /** Amount of `b` received. */ out: number;
  /** Value at the time of the swaps. */ usd: number;
  /** Number of swaps in the pair. */ n: number;
};

export type Effect = {
  /** Value today of what was received minus value today of what was given up. */
  effectUsd: number;
  /** Value today of the assets given up: what the wallet would hold in them had it not swapped. */
  keptUsd: number;
  /** Value today of the assets received. */
  heldUsd: number;
  /** effectUsd as a share of keptUsd, in percent. Null when nothing priced was swapped. */
  effectPct: number | null;
  /** Total traded at the time of each swap, in USD. */
  volumeUsd: number;
  count: number;
  /** Swaps left out of the effect because an asset has no price now. */
  unpriced: number;
  /** Net result per asset (received minus given, at today's price), largest gain first. */
  byAsset: Array<{ symbol: string; usd: number }>;
};

export function rebalanceEffect(pairs: Pair[], priceOf: (symbol: string) => number): Effect {
  let kept = 0,
    held = 0,
    volume = 0,
    count = 0,
    unpriced = 0;
  const net = new Map<string, number>();
  for (const p of pairs) {
    if (![p.qty, p.out, p.usd, p.n].every(Number.isFinite) || p.qty < 0 || p.out < 0 || p.usd < 0 || p.n < 0)
      continue;
    count += p.n;
    volume += p.usd;
    const pa = priceOf(p.a),
      pb = priceOf(p.b);
    if (!(pa > 0) || !(pb > 0)) {
      unpriced += p.n;
      continue;
    }
    kept += p.qty * pa;
    held += p.out * pb;
    net.set(p.a, (net.get(p.a) ?? 0) - p.qty * pa);
    net.set(p.b, (net.get(p.b) ?? 0) + p.out * pb);
  }
  const byAsset = [...net.entries()].map(([symbol, usd]) => ({ symbol, usd })).sort((x, y) => y.usd - x.usd);
  return {
    effectUsd: held - kept,
    keptUsd: kept,
    heldUsd: held,
    effectPct: kept > 0 ? ((held - kept) / kept) * 100 : null,
    volumeUsd: volume,
    count,
    unpriced,
    byAsset,
  };
}
