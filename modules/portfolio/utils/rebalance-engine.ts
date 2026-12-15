/**
 * Rebalancing engine: pure functions, no React, no network.
 *
 * Method (see "Riset Rebalancing Aset untuk SAMA"): a tolerance band decides WHETHER to rebalance, a full-portfolio
 * calculation decides WHAT to trade, and USDC is the cash leg so that money bought always equals money sold.
 *
 *  1. Band: an asset is out of band when |weight - target| > max(ABS_BAND_PTS, REL_BAND * target).
 *  2. Sizing: every tracked asset moves to its target value; trades under the dust floor are dropped.
 *  3. Balance: whatever the dropped trades leave over is absorbed by USDC, and buys are scaled down if cash is short,
 *     so the plan never asks to spend money the wallet does not have.
 *  4. Orders: sells are paired with buys directly (one sealed order covers both), the rest goes through USDC.
 */

export const CASH = "USDC";

/** Band width: absolute points and share of the target, whichever is wider. Starting values from the research, to be tuned on SAMA data. */
export const ABS_BAND_PTS = 5;
export const REL_BAND = 0.2;

/** Under this many USD a trade is dust and is skipped. */
export const MIN_TRADE_USD = 1;

/** Worst case a sealed order may fill below the reference price. Used for each order's `minReceive` and for "minimum value after". */
export const SLIPPAGE = 0.01;

export type Row = {
  symbol: string;
  /** Value held, in USD. */
  value: number;
  /** Share of the tracked mix now, in percent. */
  current: number;
  target: number;
  /** Target minus current, in points. Positive means under target. */
  diff: number;
};

export type Band = {
  /** True when at least one asset is outside its band. */
  breached: boolean;
  /** The asset furthest outside (or closest to the edge of) its band, with how far it is: 1 means exactly on the edge. */
  worst: { symbol: string; ratio: number; limitPts: number; driftPts: number } | null;
};

export function bandFor(target: number, absPts: number = ABS_BAND_PTS, rel: number = REL_BAND): number {
  return Math.max(absPts, rel * target);
}

export function bandStatus(rows: Row[], absPts: number = ABS_BAND_PTS, rel: number = REL_BAND): Band {
  let worst: Band["worst"] = null;
  for (const r of rows) {
    const limitPts = bandFor(r.target, absPts, rel);
    const driftPts = Math.abs(r.current - r.target);
    const ratio = driftPts / limitPts;
    if (!worst || ratio > worst.ratio) worst = { symbol: r.symbol, ratio, limitPts, driftPts };
  }
  return { breached: !!worst && worst.ratio > 1 + 1e-12, worst };
}

export type PartialOptions = {
  /** Share of the distance back to target that is closed for each asset that is moved: 1 is all the way, 0.5 halfway. */
  share: number;
  /** When true only assets outside their band are moved; the rest stay where they are. */
  onlyBreached: boolean;
  absPts?: number;
  rel?: number;
  cash?: string;
};

/**
 * Turns the real mix into the mix the plan should aim for. The default plan moves every asset to its target; this
 * variant moves only the assets that broke their band, and only part of the way. Fewer and smaller orders mean
 * less turnover, and with a sealed batch that is less to match. USDC absorbs whatever the moved assets free or need.
 */
export function partialTargets(rows: Row[], opts: PartialOptions): Row[] {
  const { share, onlyBreached, absPts = ABS_BAND_PTS, rel = REL_BAND, cash = CASH } = opts;
  const moved = rows.map((r) => {
    if (r.symbol === cash) return r;
    const out = Math.abs(r.current - r.target) > bandFor(r.target, absPts, rel);
    if (onlyBreached && !out) return { ...r, target: r.current, diff: 0 };
    const target = r.current + (r.target - r.current) * share;
    return { ...r, target, diff: target - r.current };
  });
  const sum = moved.filter((r) => r.symbol !== cash).reduce((s, r) => s + r.target, 0);
  return moved.map((r) => (r.symbol === cash ? { ...r, target: 100 - sum, diff: 100 - sum - r.current } : r));
}

export type Move = { side: "sell" | "buy"; symbol: string; usd: number };

/** One sealed order: sell `usd` worth of `from` for `to`. */
export type Order = { from: string; to: string; usd: number };

export type Sizing = {
  /** Non-cash moves, after the dust floor and the cash limit. */
  moves: Move[];
  /** USD sold and bought across `moves` (buys may have been scaled down). */
  sells: number;
  buys: number;
  /** What the cash leg does: positive means USDC grows. */
  cashDelta: number;
  /** Buys were cut because the wallet's cash plus the sales could not pay for them. */
  scaledBuys: boolean;
  orders: Order[];
};

/** Works out the moves and the sealed orders that bring `rows` to their targets. */
export function sizeTrades(rows: Row[], cash: string = CASH, minUsd: number = MIN_TRADE_USD): Sizing {
  const total = rows.reduce((s, r) => s + r.value, 0);
  const cashRow = rows.find((r) => r.symbol === cash);

  const moves: Move[] = [];
  for (const r of rows) {
    if (r.symbol === cash) continue;
    const delta = (r.target / 100) * total - r.value;
    if (Math.abs(delta) < minUsd) continue;
    moves.push({ side: delta < 0 ? "sell" : "buy", symbol: r.symbol, usd: Math.abs(delta) });
  }

  let sells = moves.filter((m) => m.side === "sell").reduce((s, m) => s + m.usd, 0);
  let buys = moves.filter((m) => m.side === "buy").reduce((s, m) => s + m.usd, 0);
  let scaledBuys = false;

  if (cashRow) {
    // Buys are paid by the sales plus the cash already held.
    const available = sells + cashRow.value;
    if (buys > available + 1e-9) {
      const k = available / buys;
      for (const m of moves) if (m.side === "buy") m.usd *= k;
      buys = available;
      scaledBuys = true;
    }
  } else if (sells > 0 && buys > 0) {
    // No cash leg in the target: the smaller side sets the size of both.
    const m = Math.min(sells, buys);
    const ks = m / sells;
    const kb = m / buys;
    for (const mv of moves) mv.usd *= mv.side === "sell" ? ks : kb;
    scaledBuys = buys > m + 1e-9;
    sells = m;
    buys = m;
  } else {
    moves.length = 0;
    sells = 0;
    buys = 0;
  }

  const live = moves.filter((m) => m.usd >= minUsd);
  moves.length = 0;
  moves.push(...live);
  sells = moves.filter((m) => m.side === "sell").reduce((s, m) => s + m.usd, 0);
  buys = moves.filter((m) => m.side === "buy").reduce((s, m) => s + m.usd, 0);

  moves.sort((a, b) => (a.side === b.side ? b.usd - a.usd : a.side === "sell" ? -1 : 1));
  return { moves, sells, buys, cashDelta: sells - buys, scaledBuys, orders: pairOrders(moves, cash, minUsd) };
}

/** Pairs the biggest sell with the biggest buy and so on; what is left on one side goes through the cash asset. */
export function pairOrders(moves: Move[], cash: string = CASH, minUsd: number = MIN_TRADE_USD): Order[] {
  const sells = moves
    .filter((m) => m.side === "sell")
    .map((m) => ({ symbol: m.symbol, left: m.usd }))
    .sort((a, b) => b.left - a.left);
  const buys = moves
    .filter((m) => m.side === "buy")
    .map((m) => ({ symbol: m.symbol, left: m.usd }))
    .sort((a, b) => b.left - a.left);
  const orders: Order[] = [];
  let i = 0;
  let j = 0;
  while (i < sells.length && j < buys.length) {
    const m = Math.min(sells[i]!.left, buys[j]!.left);
    if (m >= minUsd) orders.push({ from: sells[i]!.symbol, to: buys[j]!.symbol, usd: m });
    sells[i]!.left -= m;
    buys[j]!.left -= m;
    if (sells[i]!.left < 1e-9) i++;
    if (buys[j]!.left < 1e-9) j++;
  }
  for (; i < sells.length; i++)
    if (sells[i]!.left >= minUsd) orders.push({ from: sells[i]!.symbol, to: cash, usd: sells[i]!.left });
  for (; j < buys.length; j++)
    if (buys[j]!.left >= minUsd) orders.push({ from: cash, to: buys[j]!.symbol, usd: buys[j]!.left });
  return orders;
}

/** Lowest value the wallet can end with: every order is guaranteed at least (1 - SLIPPAGE) of its reference value. */
export const minValueAfter = (portfolioUsd: number, orders: Order[]): number =>
  portfolioUsd - orders.reduce((s, o) => s + o.usd, 0) * SLIPPAGE;

/** Calendar quarters use UTC so a change of device timezone cannot retrigger a review. */
export function nextQuarter(timestamp: number) {
  const date = new Date(timestamp);
  return Date.UTC(date.getUTCFullYear(), (Math.floor(date.getUTCMonth() / 3) + 1) * 3, 1);
}

export function reviewTrigger(breached: boolean, quarterlySince: number, lastFull: number, now: number) {
  if (quarterlySince > 0 && now >= nextQuarter(Math.max(quarterlySince, lastFull))) return "quarterly";
  return breached ? "drift" : "hold";
}
