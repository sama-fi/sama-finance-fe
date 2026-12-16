import type { AdviceFacts, AssetFacts } from "@/modules/rebalance/utils/advisor";

/** Shared by the advice and chat routes: the exact shape of the facts, the "numbers must be in the facts" check and a rate limit. */

const SYMBOL = /^[A-Za-z0-9.]{1,12}$/;
const num = (v: unknown, max = 1e13): number | null =>
  typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= max ? v : null;
const numOrNull = (v: unknown, max = 1e13): number | null =>
  v === null || v === undefined ? null : num(v, max);
const text = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.length <= max ? v : null;
const arr = (v: unknown, max: number): unknown[] | null => (Array.isArray(v) && v.length <= max ? v : null);
const bad = (): never => {
  throw new Error("bad");
};
const need = <T>(v: T | null): T => (v === null ? bad() : v);

/** Accepts only the exact shape of AdviceFacts, with sizes capped. Returns null for anything else. */
export function parseFacts(body: unknown): AdviceFacts | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  try {
    const holdings = need(arr(b.holdings, 24)),
      outside = need(arr(b.outside, 24)),
      orders = need(arr(b.orders, 48)),
      notes = need(arr(b.notes, 16)),
      market = need(arr(b.market, 24));
    const band = b.band as Record<string, unknown> | undefined;
    if (!band || typeof band.breached !== "boolean" || typeof b.buysReduced !== "boolean") return null;
    const sym = (v: unknown) => {
      const s = text(v, 12);
      return s && SYMBOL.test(s) ? s : bad();
    };
    return {
      circleSearch: b.circleSearch === true,
      review: b.review === "quarterly" || b.review === "hold" || b.review === "drift" ? b.review : undefined,
      portfolioUsd: need(num(b.portfolioUsd)),
      holdings: holdings.map((h) => {
        const o = h as Record<string, unknown>;
        return {
          symbol: sym(o.symbol),
          valueUsd: need(num(o.valueUsd)),
          nowPct: need(num(o.nowPct, 100)),
          estimatedGainPct: numOrNull(o.estimatedGainPct),
          targetPct: need(num(o.targetPct, 100)),
        };
      }),
      outside: outside.map((h) => {
        const o = h as Record<string, unknown>;
        return { symbol: sym(o.symbol), usd: need(num(o.usd)) };
      }),
      band: {
        breached: band.breached,
        furthest: band.furthest === null ? null : sym(band.furthest),
        driftPts: need(num(band.driftPts, 100)),
        limitPts: need(num(band.limitPts, 100)),
      },
      orders: orders.map((h) => {
        const o = h as Record<string, unknown>;
        return { from: sym(o.from), to: sym(o.to), usd: need(num(o.usd)) };
      }),
      buysReduced: b.buysReduced,
      market: market.map((h): AssetFacts => {
        const o = h as Record<string, unknown>;
        const trend =
          o.trend === null
            ? null
            : o.trend === "up" || o.trend === "down" || o.trend === "range"
              ? o.trend
              : bad();
        return {
          symbol: sym(o.symbol),
          trend,
          rsi14: numOrNull(o.rsi14, 100),
          mom30Pct: numOrNull(o.mom30Pct, 1e5),
          vsSma50Pct: numOrNull(o.vsSma50Pct, 1e5),
          vol30Pct: numOrNull(o.vol30Pct, 1e5),
          drawdown90Pct: numOrNull(o.drawdown90Pct, 100),
          riskSharePct: numOrNull(o.riskSharePct, 100),
          peRatio: numOrNull(o.peRatio, 1e6),
          revenueGrowthPct: numOrNull(o.revenueGrowthPct, 1e6),
          netMarginPct: numOrNull(o.netMarginPct, 1e6),
          volume24hUsd: numOrNull(o.volume24hUsd),
        };
      }),
      avgCorrelation: numOrNull(b.avgCorrelation, 1),
      notes: notes.map((n) => need(text(n, 500))),
    };
  } catch {
    return null;
  }
}

/** Every number written in `s`, as written ("12.5" gives 12.5, "$1,200" gives 1200). */
const numbersIn = (s: string): number[] =>
  (s.match(/\d[\d,]*\.?\d*/g) ?? []).map((m) => Number(m.replace(/,/g, ""))).filter(Number.isFinite);

/** Numbers present in the facts (and in the symbols' digits, such as "50" in "50-day" which the notes carry). */
export const allowedNumbers = (facts: AdviceFacts): number[] =>
  (JSON.stringify(facts).match(/-?\d+\.?\d*/g) ?? []).map(Number);

/** A number in the AI's text is allowed when it is in the facts (up to rounding), a tiny count such as "2 orders", or one of the fixed windows named in the facts. */
const WINDOWS = new Set([14, 30, 50, 90, 200, 365]);
export const grounded = (s: string, allowed: number[]): boolean =>
  numbersIn(s).every(
    (n) =>
      (Number.isInteger(n) && n <= 3) ||
      WINDOWS.has(n) ||
      allowed.some((a) => Math.abs(a - n) <= 0.51 || Math.abs(Math.abs(a) - n) <= 0.51),
  );

// Small per-instance limiter: this endpoint spends the operator's AI budget.
const hits = new Map<string, { n: number; reset: number }>();
const LIMIT = 8;
const WINDOW_MS = 60_000;
export function limited(ip: string, scope = "advice"): boolean {
  const now = Date.now();
  const id = `${scope}:${ip}`;
  const h = hits.get(id);
  if (!h || h.reset < now) {
    hits.set(id, { n: 1, reset: now + WINDOW_MS });
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    return false;
  }
  h.n += 1;
  return h.n > LIMIT;
}

