import type { Trade } from "@/modules/match/types/match";
import { FEE_RATE } from "@/modules/swap/utils/quote";
import type { PairStats } from "@/modules/swap/types/swap";
import type { Balances, Target } from "@/modules/portfolio/types/portfolio";
import {
  ABS_BAND_PTS,
  CASH,
  bandStatus,
  minValueAfter,
  sizeTrades,
  type Band,
  type Order,
  type Row,
} from "@/modules/portfolio/utils/rebalance-engine";

export type DriftRow = Row;

export function driftRows(balances: Balances, target: Target, priceOf: (s: string) => number): DriftRow[] {
  // The mix is the assets in the target. Add an asset at 0% on the Target screen to sell it off; leave it out to keep it untouched.
  const symbols = Object.keys(target);
  const values = symbols.map((s) => (balances[s] ?? 0) * priceOf(s));
  const total = values.reduce((a, b) => a + b, 0) || 1;
  return symbols.map((symbol, i) => {
    const current = (values[i]! / total) * 100;
    const t = Number(target[symbol]);
    return { symbol, value: values[i]!, current, target: t, diff: t - current };
  });
}

/** How far the whole mix is from the target, in percent (half the sum of the gaps). */
export const totalDrift = (rows: DriftRow[]): number => rows.reduce((s, r) => s + Math.abs(r.diff), 0) / 2;

export type PlanTrade = Trade & { circleName: string; circleId: string | null };

export type RebalancePlan = {
  trades: PlanTrade[];
  /** The sealed orders that carry out the trades: sells paired with buys, the rest through USDC. */
  orders: Order[];
  /** Whether any asset is outside its tolerance band. Inside the band a rebalance is optional. */
  band: Band;
  /** Buys were cut because the wallet's cash plus the sales could not pay for them in full. */
  scaledBuys: boolean;
  /** Total executable order input, counted once per pair. */
  total: number;
  /** Lowest portfolio value after the orders, given the slippage guard on each one. */
  minAfter: number;
  portfolioUsd: number;
};

const circleOf = (a: string, b: string) => ({
  circleName: `${a} · ${b}`,
  circleId: [a, b].sort().join("-").toLowerCase(),
});

/** The trades that bring the whole mix back to target. USDC is the cash leg, so what is bought always equals what is sold. */
export function buildPlan(rows: DriftRow[], priceOf: (s: string) => number): RebalancePlan {
  const portfolioUsd = rows.reduce((s, r) => s + r.value, 0);
  const sized = sizeTrades(rows);
  const trades: PlanTrade[] = sized.moves.map((m) => ({
    side: m.side,
    symbol: m.symbol,
    units: m.usd / (priceOf(m.symbol) || 1),
    usd: m.usd,
    ...circleOf(m.symbol, CASH),
  }));
  return {
    trades,
    orders: sized.orders,
    band: bandStatus(rows, ABS_BAND_PTS, 0),
    scaledBuys: sized.scaledBuys,
    total: sized.orders.reduce((sum, o) => sum + o.usd, 0),
    minAfter: minValueAfter(portfolioUsd, sized.orders),
    portfolioUsd,
  };
}

export type PairLeg = { a: string; b: string; usd: number; stats: PairStats };

export type RebalanceInfo = {
  /** One entry per sealed order, each joining a Circle. */
  pairs: PairLeg[];
  traded: number;
  people: number;
  circles: number;
  waitSeconds: number;
  feeUsd: number;
};

/** The Circles the plan's orders join, with what is known about each. No match rate is guessed: it is only known after the round. */
export function rebalanceInfo(
  plan: RebalancePlan,
  statsOf: (a: string, b: string) => PairStats,
): RebalanceInfo {
  const pairs: PairLeg[] = plan.orders.map((o) => ({
    a: o.from,
    b: o.to,
    usd: o.usd,
    stats: statsOf(o.from, o.to),
  }));
  let people = 0;
  let wait = 0;
  const seen = new Set<string>();
  for (const p of pairs) {
    wait = Math.max(wait, p.stats.waitSeconds);
    const key = [p.a, p.b].sort().join("|");
    if (!seen.has(key)) {
      seen.add(key);
      if (p.stats.status !== "none") people += p.stats.people;
    }
  }
  return {
    pairs,
    traded: plan.total,
    people,
    circles: seen.size,
    waitSeconds: wait,
    feeUsd: plan.total * FEE_RATE,
  };
}

/** Preset targets offered on the Target screen. */
export const TARGET_PRESETS: Array<{ label: string; target: Target }> = [
  { label: "SAMA suggested", target: { NVDAX: 30, TSLAX: 15, AAPLX: 25, MSFTX: 20, USDC: 10 } },
  { label: "40/60 · NVDAX / USDC", target: { NVDAX: 40, USDC: 60 } },
  { label: "Stocks only 40/30/30", target: { NVDAX: 40, AAPLX: 30, TSLAX: 30, MSFTX: 0, USDC: 0 } },
  { label: "Equal", target: { NVDAX: 20, AAPLX: 20, TSLAX: 20, MSFTX: 20, USDC: 20 } },
];

/** Keep the original pair and amount when the user approves just one order. */
export function singleOrderPlan(
  plan: RebalancePlan,
  order: Order,
  priceOf: (s: string) => number,
): RebalancePlan {
  if (!plan.orders.includes(order)) throw new Error("Review the updated plan first.");
  const trades = plan.trades
    .filter((t) => t.symbol === order.from || t.symbol === order.to)
    .map((t) => ({
      ...t,
      usd: order.usd,
      units: order.usd / priceOf(t.symbol),
      ...circleOf(order.from, order.to),
    }));
  return {
    ...plan,
    trades,
    orders: [order],
    total: order.usd,
    minAfter: minValueAfter(plan.portfolioUsd, [order]),
  };
}
