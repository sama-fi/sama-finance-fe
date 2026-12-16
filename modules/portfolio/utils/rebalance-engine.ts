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
export function validMix(rows: Row[]) {
  return (
    rows.length > 0 &&
    new Set(rows.map((r) => r.symbol)).size === rows.length &&
    rows.every(
      (r) =>
        r.symbol &&
        Number.isFinite(r.value) &&
        r.value >= 0 &&
        Number.isFinite(r.target) &&
        r.target >= 0 &&
        r.target <= 100,
    ) &&
    Math.abs(rows.reduce((sum, r) => sum + r.target, 0) - 100) < 1e-9
  );
}

export function sizeTrades(rows: Row[], cash: string = CASH, minUsd: number = MIN_TRADE_USD): Sizing {
  const total = rows.reduce((s, r) => s + r.value, 0);
  const cashRow = rows.find((r) => r.symbol === cash);
  if (!validMix(rows) || !Number.isFinite(total) || !(total > 0) || !(minUsd > 0))
    return { moves: [], orders: [], buys: 0, sells: 0, cashDelta: 0, scaledBuys: false };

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
  const orders = pairOrders(live, cash, minUsd, cashRow?.value);
  // Dust can disappear on either side of a split. Report only executable flows.
  const executed = live
    .map((m) => ({
      ...m,
      usd: orders.reduce((sum, o) => sum + ((m.side === "sell" ? o.from : o.to) === m.symbol ? o.usd : 0), 0),
    }))
    .filter((m) => m.usd > 0)
    .sort((a, b) => (a.side === b.side ? b.usd - a.usd : a.side === "sell" ? -1 : 1));
  sells = executed.filter((m) => m.side === "sell").reduce((s, m) => s + m.usd, 0);
  const filledBuys = executed.filter((m) => m.side === "buy").reduce((s, m) => s + m.usd, 0);
  return {
    moves: executed,
    sells,
    buys: filledBuys,
    cashDelta: sells - filledBuys,
    scaledBuys: scaledBuys || filledBuys + 1e-9 < buys,
    orders,
  };
}

/** Pairs the biggest sell with the biggest buy and so on; what is left on one side goes through the cash asset. */
export function pairOrders(
  moves: Move[],
  cash: string = CASH,
  minUsd: number = MIN_TRADE_USD,
  cashBalance?: number,
): Order[] {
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
    if (m < minUsd) {
      if (sells[i]!.left < minUsd) i++;
      if (buys[j]!.left < minUsd) j++;
      continue;
    }
    orders.push({ from: sells[i]!.symbol, to: buys[j]!.symbol, usd: m });
    sells[i]!.left -= m;
    buys[j]!.left -= m;
    if (sells[i]!.left < 1e-9) i++;
    if (buys[j]!.left < 1e-9) j++;
  }
  if (cashBalance === undefined) return orders;
  for (; i < sells.length; i++)
    if (sells[i]!.left >= minUsd) orders.push({ from: sells[i]!.symbol, to: cash, usd: sells[i]!.left });
  for (; j < buys.length; j++) {
    const usd = Math.min(cashBalance, buys[j]!.left);
    if (usd >= minUsd) {
      orders.push({ from: cash, to: buys[j]!.symbol, usd });
      cashBalance -= usd;
    }
  }
  return orders;
}

/** Value both legs at the reviewed prices. A partial fill reduces the debit too. */
export function projectedGap(rows: Row[], orders: Order[], loss = 0, fill = 1) {
  if (!validMix(rows) || !(loss >= 0 && loss < 1 && fill >= 0 && fill <= 1)) return Infinity;
  const values = new Map(rows.map((r) => [r.symbol, r.value]));
  for (const { from, to, usd } of orders) {
    const held = values.get(from),
      bought = values.get(to);
    if (
      held === undefined ||
      bought === undefined ||
      from === to ||
      !(usd > 0) ||
      !Number.isFinite(usd) ||
      usd * fill > held + 1e-8
    )
      return Infinity;
    values.set(from, held - usd * fill);
    values.set(to, bought + usd * fill * (1 - loss));
  }
  const total = [...values.values()].reduce((a, b) => a + b, 0);
  if (!(total > 0 && Number.isFinite(total))) return Infinity;
  return Math.max(...rows.map((r) => Math.abs((values.get(r.symbol)! / total) * 100 - r.target)));
}

export function reviewOrders(rows: Row[], orders: Order[]) {
  const current = projectedGap(rows, []);
  const full = projectedGap(rows, orders, SLIPPAGE);
  const repeated = new Set(orders.map((o) => o.from)).size !== orders.length;
  const candidates = orders
    .map((order) => ({
      order,
      gap: projectedGap(rows, [order]),
      minimumGap: projectedGap(rows, [order], SLIPPAGE),
      halfGap: projectedGap(rows, [order], SLIPPAGE, 0.5),
    }))
    .sort(
      (a, b) =>
        Math.max(a.gap, a.minimumGap) - Math.max(b.gap, b.minimumGap) ||
        a.halfGap - b.halfGap ||
        a.order.usd - b.order.usd,
    );
  const best = candidates[0];
  const limit = ABS_BAND_PTS * (1 + 1e-12);
  const enough = !!best && Math.max(best.gap, best.minimumGap) <= limit;
  const within = current <= limit;
  const fullEnough = Math.max(full, projectedGap(rows, orders)) <= limit;
  const recommended = !within && enough ? best : undefined;
  return { current, full, fullEnough, repeated, within, recommended, candidates };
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
