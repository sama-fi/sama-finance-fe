import {
  CASH,
  bandStatus,
  partialTargets,
  sizeTrades,
  type Row,
} from "../../portfolio/utils/rebalance-engine.ts";

/**
 * Daily backtest of a rebalancing policy. It calls the same `bandStatus` and `sizeTrades` the app uses, so what is
 * measured here is the shipped logic. Prices are daily closes in USD; USDC is cash at 1.
 */

export type Policy =
  | { kind: "hold" }
  | { kind: "calendar"; everyDays: number }
  | { kind: "band"; absPts: number; rel: number }
  /** Band trigger, but only the assets outside their band move, and only `share` of the way to target. */
  | { kind: "band-partial"; absPts: number; rel: number; share: number; onlyBreached: boolean }
  /** Band, but a buy of an asset in a downtrend is held back (strategic rebalancing). `skip(sym, t)` says whether to hold a buy back. */
  | { kind: "band-defer"; absPts: number; rel: number; skip: (symbol: string, day: number) => boolean };

export type SimInput = {
  /** Stocks in the mix, each with a daily close for every day. Same length as `days`. */
  prices: Record<string, number[]>;
  target: Record<string, number>;
  policy: Policy;
  /** Cost per dollar of order, in basis points. Orders are SAMA matches or Jupiter swaps; the mix of the two is unknown, so this is swept. */
  costBps: number;
  days: number;
  from?: number;
  initial?: number;
};

export type SimResult = { values: number[]; rebalances: number; traded: number; costPaid: number };

const priceAt = (prices: Record<string, number[]>, s: string, t: number) => (s === CASH ? 1 : prices[s]![t]!);

export function simulate({
  prices,
  target,
  policy,
  costBps,
  days,
  from = 0,
  initial = 10_000,
}: SimInput): SimResult {
  const symbols = Object.keys(target);
  const units: Record<string, number> = {};
  for (const s of symbols) units[s] = (initial * (target[s]! / 100)) / priceAt(prices, s, from);
  const values: number[] = [];
  let rebalances = 0,
    traded = 0,
    costPaid = 0;

  for (let t = from; t < days; t++) {
    const held = symbols.map((s) => units[s]! * priceAt(prices, s, t));
    const total = held.reduce((a, b) => a + b, 0);
    let act = false;
    const rows: Row[] = symbols.map((symbol, i) => {
      const current = (held[i]! / total) * 100;
      return { symbol, value: held[i]!, current, target: target[symbol]!, diff: target[symbol]! - current };
    });
    if (policy.kind === "calendar") act = t - from > 0 && (t - from) % policy.everyDays === 0;
    else if (policy.kind === "band" || policy.kind === "band-defer" || policy.kind === "band-partial")
      act = bandStatus(rows, policy.absPts, policy.rel).breached;

    if (act) {
      let plan = rows;
      if (policy.kind === "band-defer") {
        // Treat a deferred buy as if the asset were already at target, so no money is sent to it.
        plan = rows.map((r) =>
          r.symbol !== CASH && r.diff > 0 && policy.skip(r.symbol, t)
            ? { ...r, target: r.current, diff: 0 }
            : r,
        );
        const sum = plan.reduce((s, r) => s + r.target, 0);
        // The freed money stays in cash: put the leftover share on USDC.
        plan = plan.map((r) =>
          r.symbol === CASH
            ? { ...r, target: r.target + (100 - sum), diff: r.target + (100 - sum) - r.current }
            : r,
        );
      }
      if (policy.kind === "band-partial")
        plan = partialTargets(rows, {
          share: policy.share,
          onlyBreached: policy.onlyBreached,
          absPts: policy.absPts,
          rel: policy.rel,
        });
      const z = sizeTrades(plan);
      if (z.orders.length) {
        rebalances++;
        for (const o of z.orders) {
          const fee = (o.usd * costBps) / 1e4;
          units[o.from]! -= o.usd / priceAt(prices, o.from, t);
          units[o.to]! += (o.usd - fee) / priceAt(prices, o.to, t);
          traded += o.usd;
          costPaid += fee;
        }
      }
    }
    values.push(symbols.reduce((a, s) => a + units[s]! * priceAt(prices, s, t), 0));
  }
  return { values, rebalances, traded, costPaid };
}

export type Metrics = {
  totalReturnPct: number;
  volPct: number;
  sharpe: number;
  maxDrawdownPct: number;
  turnoverX: number;
  rebalances: number;
};

/** Annualised on 365 days: these tokens price every day, weekends included. */
export function metrics(r: SimResult): Metrics {
  const v = r.values;
  const rets = v.slice(1).map((x, i) => x / v[i]! - 1);
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const sd = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, rets.length - 1));
  let peak = v[0]!,
    dd = 0;
  for (const x of v) {
    peak = Math.max(peak, x);
    dd = Math.min(dd, x / peak - 1);
  }
  const avg = v.reduce((a, b) => a + b, 0) / v.length;
  return {
    totalReturnPct: (v.at(-1)! / v[0]! - 1) * 100,
    volPct: sd * Math.sqrt(365) * 100,
    sharpe: sd > 0 ? (mean / sd) * Math.sqrt(365) : 0,
    maxDrawdownPct: dd * 100,
    turnoverX: r.traded / avg,
    rebalances: r.rebalances,
  };
}
