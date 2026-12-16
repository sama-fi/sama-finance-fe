/**
 * Technical read of daily closes. Pure functions over numbers: no network, no guessing. Every figure here is computed
 * from the price history the indexer serves; nothing is a forecast.
 */

export type Trend = "up" | "down" | "range";

export type Technical = {
  symbol: string;
  last: number;
  sma20: number | null;
  sma50: number | null;
  sma200: number | null;
  /** Last close against its 50-day average, in percent. */
  vsSma50Pct: number | null;
  /** Wilder's RSI over 14 days, 0 to 100. */
  rsi14: number | null;
  mom30Pct: number | null;
  mom90Pct: number | null;
  /** Standard deviation of the last 30 daily returns, annualised on 365 days (these tokens price every day). */
  vol30Pct: number | null;
  /** How far the last close is below the highest close of the last 90 days (0 or negative). */
  drawdown90Pct: number | null;
  trend: Trend;
  days: number;
};

export const sma = (a: number[], n: number, end = a.length): number | null => {
  if (end < n || n <= 0) return null;
  let s = 0;
  for (let i = end - n; i < end; i++) s += a[i]!;
  return s / n;
};

export const dailyReturns = (a: number[]): number[] => a.slice(1).map((x, i) => x / a[i]! - 1);

export function rsi(a: number[], n = 14): number | null {
  if (a.length < n + 1) return null;
  let gain = 0,
    loss = 0;
  for (let i = 1; i <= n; i++) {
    const d = a[i]! - a[i - 1]!;
    if (d >= 0) gain += d;
    else loss -= d;
  }
  gain /= n;
  loss /= n;
  for (let i = n + 1; i < a.length; i++) {
    const d = a[i]! - a[i - 1]!;
    gain = (gain * (n - 1) + Math.max(d, 0)) / n;
    loss = (loss * (n - 1) + Math.max(-d, 0)) / n;
  }
  if (loss === 0) return gain === 0 ? 50 : 100;
  return 100 - 100 / (1 + gain / loss);
}

const stdev = (r: number[]): number => {
  if (r.length < 2) return 0;
  const m = r.reduce((x, y) => x + y, 0) / r.length;
  return Math.sqrt(r.reduce((x, y) => x + (y - m) ** 2, 0) / (r.length - 1));
};

const change = (a: number[], n: number): number | null =>
  a.length > n ? (a.at(-1)! / a[a.length - 1 - n]! - 1) * 100 : null;

/** Needs at least 50 closes; returns null otherwise rather than a read built on too little. */
export function technical(symbol: string, closes: number[]): Technical | null {
  const a = closes.filter((x) => Number.isFinite(x) && x > 0);
  if (a.length < 50) return null;
  const last = a.at(-1)!;
  const s20 = sma(a, 20),
    s50 = sma(a, 50),
    s200 = sma(a, 200);
  const mom30 = change(a, 30);
  const hi90 = Math.max(...a.slice(-90));
  const r30 = dailyReturns(a.slice(-31));
  let trend: Trend = "range";
  if (s50 !== null) {
    if (last > s50 && (s200 !== null ? s50 > s200 : (mom30 ?? 0) > 0)) trend = "up";
    else if (last < s50 && (s200 !== null ? s50 < s200 : (mom30 ?? 0) < 0)) trend = "down";
  }
  return {
    symbol,
    last,
    sma20: s20,
    sma50: s50,
    sma200: s200,
    vsSma50Pct: s50 ? (last / s50 - 1) * 100 : null,
    rsi14: rsi(a, 14),
    mom30Pct: mom30,
    mom90Pct: change(a, 90),
    vol30Pct: r30.length >= 20 ? stdev(r30) * Math.sqrt(365) * 100 : null,
    drawdown90Pct: (last / hi90 - 1) * 100,
    trend,
    days: a.length,
  };
}

export type TechnicalRating = {
  /** 1 (strong sell) to 5 (strong buy): the mean of the indicators' votes. */
  value: number;
  /** Votes per step, strong sell first. */
  counts: [number, number, number, number, number];
  indicators: number;
};

/** A reading of `x`: at or above `strong` is 5, above `weak` is 4, within `weak` of zero is 3, then 2 and 1 below. */
const vote = (x: number, strong: number, weak: number): 1 | 2 | 3 | 4 | 5 =>
  x >= strong ? 5 : x >= weak ? 4 : x > -weak ? 3 : x > -strong ? 2 : 1;

/**
 * Votes of the usual price indicators, each worth one: price against its 20, 50 and 200 day averages, the 30 and 90 day
 * move, the trend, and RSI (low is a buy, high is a sell, by the usual rule of thumb). Indicators that cannot be worked
 * out yet (not enough history) do not vote. This describes the past. It is not an analyst's opinion and not a forecast.
 */
export function technicalRating(t: Technical): TechnicalRating | null {
  const against = (avg: number | null) => (avg ? (t.last / avg - 1) * 100 : null);
  const votes: number[] = [];
  const add = (x: number | null, strong: number, weak: number) => {
    if (x !== null) votes.push(vote(x, strong, weak));
  };
  add(against(t.sma20), 4, 1);
  add(against(t.sma50), 8, 2);
  add(against(t.sma200), 15, 3);
  add(t.mom30Pct, 15, 4);
  add(t.mom90Pct, 25, 6);
  votes.push(t.trend === "up" ? 4 : t.trend === "down" ? 2 : 3);
  if (t.rsi14 !== null)
    votes.push(t.rsi14 <= 30 ? 5 : t.rsi14 <= 40 ? 4 : t.rsi14 < 60 ? 3 : t.rsi14 < 70 ? 2 : 1);
  if (votes.length < 4) return null;
  const counts: TechnicalRating["counts"] = [0, 0, 0, 0, 0];
  for (const v of votes) counts[v - 1]!++;
  return { value: votes.reduce((a, b) => a + b, 0) / votes.length, counts, indicators: votes.length };
}

/** Joins [ms, price] series on the UTC day, keeping only days every symbol has. Returns closes in date order. */
export function alignCloses(series: Record<string, Array<[number, number]>>): {
  dates: string[];
  closes: Record<string, number[]>;
} {
  const maps = Object.entries(series).map(
    ([s, v]) =>
      [s, new Map(v.map(([t, p]) => [new Date(t).toISOString().slice(0, 10), p] as const))] as const,
  );
  if (!maps.length) return { dates: [], closes: {} };
  const dates = [...maps[0]![1].keys()].filter((d) => maps.every(([, m]) => (m.get(d) ?? 0) > 0)).sort();
  return { dates, closes: Object.fromEntries(maps.map(([s, m]) => [s, dates.map((d) => m.get(d)!)])) };
}

const corr = (x: number[], y: number[]): number => {
  const n = Math.min(x.length, y.length);
  const mx = x.slice(-n).reduce((a, b) => a + b, 0) / n,
    my = y.slice(-n).reduce((a, b) => a + b, 0) / n;
  let sxy = 0,
    sxx = 0,
    syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[x.length - n + i]! - mx,
      dy = y[y.length - n + i]! - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
};

export type RiskRead = {
  /** Share of portfolio variance each asset contributes, summing to 1. Compare with its weight. */
  share: Record<string, number>;
  /** Average pairwise correlation of daily returns among the assets. */
  avgCorr: number;
  mostCorrelated: { a: string; b: string; corr: number } | null;
  days: number;
};

/**
 * Who drives the risk. `weights` are shares of value (summing to about 1) for the assets in `closes`; cash is left out
 * because it has no variance. Variance share of asset i = w_i * (Cov w)_i / (w' Cov w).
 */
export function riskRead(
  weights: Record<string, number>,
  closes: Record<string, number[]>,
  window = 90,
): RiskRead | null {
  const syms = Object.keys(weights).filter((s) => closes[s] && closes[s]!.length > 30 && weights[s]! > 0);
  if (syms.length < 2) return null;
  const rets = Object.fromEntries(syms.map((s) => [s, dailyReturns(closes[s]!.slice(-(window + 1)))]));
  const n = Math.min(...syms.map((s) => rets[s]!.length));
  const R = syms.map((s) => rets[s]!.slice(-n));
  const mean = R.map((r) => r.reduce((a, b) => a + b, 0) / n);
  const cov = (i: number, j: number) =>
    R[i]!.reduce((s, x, k) => s + (x - mean[i]!) * (R[j]![k]! - mean[j]!), 0) / (n - 1);
  const w = syms.map((s) => weights[s]!);
  const cw = syms.map((_, i) => w.reduce((s, wj, j) => s + cov(i, j) * wj, 0));
  const total = w.reduce((s, wi, i) => s + wi * cw[i]!, 0);
  if (!(total > 0)) return null;
  const share = Object.fromEntries(syms.map((s, i) => [s, (w[i]! * cw[i]!) / total]));
  let sum = 0,
    cnt = 0,
    best: RiskRead["mostCorrelated"] = null;
  for (let i = 0; i < syms.length; i++)
    for (let j = i + 1; j < syms.length; j++) {
      const c = corr(R[i]!, R[j]!);
      sum += c;
      cnt++;
      if (!best || c > best.corr) best = { a: syms[i]!, b: syms[j]!, corr: c };
    }
  return { share, avgCorr: sum / cnt, mostCorrelated: best, days: n };
}
