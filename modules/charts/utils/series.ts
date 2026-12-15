/** CoinGecko price history per symbol: [timestamp ms, USD price]. */
export type Series = Record<string, Array<[number, number]>>;
export type Point = { ts: number; v: number };
export const RANGES = [
  { value: "1", label: "24h" },
  { value: "7", label: "7d" },
  { value: "30", label: "30d" },
  { value: "90", label: "90d" },
  { value: "365", label: "1y" },
] as const;
export type RangeDays = (typeof RANGES)[number]["value"];

/** Price at each moment of a sorted series: walks forward, so a whole pass is linear. */
function cursor(points: Array<[number, number]> | undefined): (t: number) => number | null {
  let i = 0;
  return (t) => {
    if (!points?.length) return null;
    while (i + 1 < points.length && points[i + 1]![0] <= t) i++;
    return points[i]![1];
  };
}

export type Candle = { t: number; open: number; high: number; low: number; close: number };

/** Candle width per range: 24h in 15-minute candles, 7d hourly, 30d every four hours. */
export const CANDLE_MS: Record<RangeDays, number> = {
  "1": 15 * 60_000,
  "7": 60 * 60_000,
  "30": 4 * 60 * 60_000,
  "90": 24 * 60 * 60_000,
  "365": 24 * 60 * 60_000,
};

/**
 * Open/high/low/close candles from a price series: every point inside a time bucket feeds that bucket's candle (time
 * in seconds, as the chart wants). The prices are the ones CoinGecko sampled, so a candle's high and low are the
 * highest and lowest sample in it, not every tick.
 */
export function candlesFromPoints(points: Point[], bucketMs: number): Candle[] {
  const out: Candle[] = [];
  for (const { ts, v } of points) {
    if (!Number.isFinite(v) || v <= 0) continue;
    const t = Math.floor(ts / bucketMs) * bucketMs;
    const c = out[out.length - 1];
    if (c && c.t === t / 1000) {
      c.high = Math.max(c.high, v);
      c.low = Math.min(c.low, v);
      c.close = v;
    } else
      out.push({
        t: t / 1000,
        open: c ? c.close : v,
        high: Math.max(v, c ? c.close : v),
        low: Math.min(v, c ? c.close : v),
        close: v,
      });
  }
  return out;
}

/** CoinGecko candles per symbol: [time ms, open, high, low, close] in USD. */
export type Ohlc = Record<string, Array<[number, number, number, number, number]>>;

/**
 * Candles for the rate of `a` in `b` from both tokens' real CoinGecko candles. Candles pair up by time (the last `b`
 * candle at or before each `a` candle). A rate's true high and low are not the ratio of the two highs, so the open and close
 * are exact ratios and the wicks use a's extreme over b's mid price.
 */
export function pairCandles(ohlc: Ohlc, a: string, b: string): Candle[] {
  const ca = ohlc[a],
    cb = ohlc[b];
  if (!ca?.length || !cb?.length) return [];
  const out: Candle[] = [];
  let j = 0;
  for (const [t, o, h, l, c] of ca) {
    while (j + 1 < cb.length && cb[j + 1]![0] <= t) j++;
    const [, ob, , , cl] = cb[j]!;
    if (!(ob > 0) || !(cl > 0)) continue;
    const mid = (ob + cl) / 2,
      open = o / ob,
      close = c / cl;
    out.push({
      t: t / 1000,
      open,
      close,
      high: Math.max(open, close, h / mid),
      low: Math.min(open, close, l / mid),
    });
  }
  return out;
}

/** CoinGecko's own candles for one token, in USD. */
export function usdCandles(ohlc: Ohlc, symbol: string): Candle[] {
  return (ohlc[symbol] ?? [])
    .filter(([, o, h, l, c]) => o > 0 && h > 0 && l > 0 && c > 0)
    .map(([t, o, h, l, c]) => ({ t: t / 1000, open: o, high: h, low: l, close: c }));
}

/** USD price of one token over the range. */
export function usdSeries(series: Series, symbol: string): Point[] {
  return (series[symbol] ?? []).map(([ts, v]) => ({ ts, v }));
}

/** Rate of `a` in `b` over the range, from both tokens' real market prices. */
export function ratioSeries(series: Series, a: string, b: string): Point[] {
  const pb = cursor(series[b]);
  const out: Point[] = [];
  for (const [ts, x] of series[a] ?? []) {
    const y = pb(ts);
    if (y && y > 0) out.push({ ts, v: x / y });
  }
  return out;
}

/**
 * How the value of what the wallet holds now moved over the range: today's balances at CoinGecko's price at each
 * moment. Swaps, sends and claims are not replayed, so it is a price chart of the current holdings (like a DEX
 * portfolio's change), never a history of deposits. When `total` (the headline value) is given, the series is scaled
 * so its last point equals it, so the chart and the number agree without a jump.
 */
export function portfolioSeries(series: Series, balances: Record<string, number>, total?: number): Point[] {
  const syms = Object.keys(series).filter((s) => (balances[s] ?? 0) > 0 && series[s]?.length);
  if (!syms.length) return [];
  const longest = syms.slice().sort((x, y) => series[y]!.length - series[x]!.length)[0]!;
  const grid = series[longest]!.map(([t]) => t);
  const price = Object.fromEntries(syms.map((s) => [s, cursor(series[s])]));
  const pts = grid.map((ts) => {
    let sum = 0;
    for (const s of syms) {
      const p = price[s]!(ts);
      if (p != null) sum += balances[s]! * p;
    }
    return { ts, v: sum };
  });
  // Land on the headline value without bending the line: scale the whole series so its last point is `total`. The chart only
  // prices the holdings it has history for, so overwriting just the last point would add a fake jump (and a fake % change).
  const end = pts[pts.length - 1]?.v ?? 0;
  if (total != null && total > 0 && end > 0) {
    const k = total / end;
    return pts.map((x) => ({ ts: x.ts, v: x.v * k }));
  }
  return pts;
}
