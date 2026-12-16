type Snapshot = {
  stale: boolean;
  age_ms: number;
  fetched_at: number;
  prices: { symbol: string; price: string }[];
};

/** Keep the reviewed amounts fixed even when waiting for a new round. */
export function validateReference(
  snapshot: Snapshot,
  from: string,
  to: string,
  reference: { sell: number; buy: number },
  now = Date.now(),
) {
  if (
    snapshot?.stale !== false ||
    !Number.isSafeInteger(snapshot.age_ms) ||
    snapshot.age_ms < 0 ||
    snapshot.age_ms > 30_000 ||
    !Number.isSafeInteger(snapshot.fetched_at) ||
    now - snapshot.fetched_at > 30_000 ||
    snapshot.fetched_at > now + 2000 ||
    !Array.isArray(snapshot.prices)
  )
    throw new Error("Prices expired. Refresh the plan.");
  for (const [symbol, reviewed] of [
    [from, reference.sell],
    [to, reference.buy],
  ] as const) {
    const matches = snapshot.prices.filter((p) => p.symbol === symbol);
    const actual = Number(matches[0]?.price);
    if (
      matches.length !== 1 ||
      !Number.isFinite(actual) ||
      actual <= 0 ||
      !Number.isFinite(reviewed) ||
      reviewed <= 0 ||
      Math.abs(actual / reviewed - 1) > 0.005
    )
      throw new Error("Reference price changed. Refresh and review the plan.");
  }
}

export type PriceSnapshot = Snapshot;

export function closedRound(data: Uint8Array, round: number) {
  if (data.length < 17 || !Number.isSafeInteger(round)) return false;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return view.getBigUint64(8, true) === BigInt(round) && [3, 5].includes(view.getUint8(16));
}

export function validateSales(
  orders: { from: string; to: string; usd: number }[],
  assets: Record<string, { mint: string; tradable: boolean }>,
  priceOf: (symbol: string) => number,
) {
  if (!orders.length) throw new Error("No executable orders.");
  const sources = new Set<string>();
  for (const o of orders) {
    const from = assets[o.from],
      to = assets[o.to];
    if (
      !from?.tradable ||
      !to?.tradable ||
      !from.mint ||
      !to.mint ||
      from.mint === to.mint ||
      ![o.usd, priceOf(o.from), priceOf(o.to)].every((x) => Number.isFinite(x) && x > 0)
    )
      throw new Error("Invalid pair, amount or price. Refresh the plan.");
    if (sources.has(from.mint)) throw new Error("Settle one sale per token before approving another.");
    sources.add(from.mint);
  }
}
