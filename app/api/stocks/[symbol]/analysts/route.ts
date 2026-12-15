import { FUNDAMENTALS_MAP } from "@/modules/rebalance/utils/fundamentals-map";
import type { AnalystData } from "@/modules/market/types/analysts";

/**
 * GET /api/stocks/[symbol]/analysts
 *
 * Analyst consensus, the 12-month price target and EPS estimates against actuals for the company behind a token, from
 * Financial Modeling Prep (FMP_API_KEY, server-side only). The free plan has a small daily quota and covers only some
 * symbols, so each answer is kept for hours and a symbol the plan does not cover simply has no analyst section.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BASE = "https://financialmodelingprep.com/stable";
const TTL_MS = 6 * 3_600_000;
const cache = new Map<string, { at: number; data: AnalystData | null }>();

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const count = (v: unknown): number => (num(v) != null && num(v)! >= 0 ? Math.round(num(v)!) : 0);

async function fmp(path: string, ticker: string, key: string): Promise<unknown[] | "plan" | null> {
  try {
    const res = await fetch(`${BASE}/${path}?symbol=${encodeURIComponent(ticker)}&apikey=${key}`, {
      signal: AbortSignal.timeout(8000),
      headers: { accept: "application/json" },
    });
    if (res.status === 402 || res.status === 403) return "plan";
    if (!res.ok) return null;
    const body: unknown = await res.json();
    return Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

const first = (r: unknown[] | "plan" | null): Record<string, unknown> | null =>
  Array.isArray(r) && r[0] && typeof r[0] === "object" ? (r[0] as Record<string, unknown>) : null;

function labelOf(v: number): NonNullable<AnalystData["ratings"]>["label"] {
  return v >= 4.5 ? "Strong buy" : v >= 3.5 ? "Buy" : v >= 2.5 ? "Hold" : v >= 1.5 ? "Sell" : "Strong sell";
}

async function load(ticker: string, key: string): Promise<AnalystData | null> {
  const [g, p, e] = await Promise.all([
    fmp("grades-consensus", ticker, key),
    fmp("price-target-consensus", ticker, key),
    fmp("earnings", ticker, key),
  ]);

  const gr = first(g);
  let ratings: AnalystData["ratings"] = null;
  if (gr) {
    const c = {
      strongBuy: count(gr.strongBuy),
      buy: count(gr.buy),
      hold: count(gr.hold),
      sell: count(gr.sell),
      strongSell: count(gr.strongSell),
    };
    const n = c.strongBuy + c.buy + c.hold + c.sell + c.strongSell;
    if (n > 0) {
      const value = (5 * c.strongBuy + 4 * c.buy + 3 * c.hold + 2 * c.sell + 1 * c.strongSell) / n;
      ratings = { ...c, analysts: n, value, label: labelOf(value) };
    }
  }

  const pt = first(p);
  const consensus = pt ? (num(pt.targetConsensus) ?? num(pt.targetMedian)) : null;
  const target =
    pt && consensus != null && consensus > 0
      ? { consensus, high: num(pt.targetHigh), low: num(pt.targetLow) }
      : null;

  let earnings: AnalystData["earnings"] = null;
  if (Array.isArray(e)) {
    const today = new Date().toISOString().slice(0, 10);
    const rows = e.filter(
      (x): x is Record<string, unknown> =>
        !!x && typeof x === "object" && typeof (x as { date?: unknown }).date === "string",
    );
    const reported = rows
      .filter((x) => num(x.epsActual) != null && num(x.epsEstimated) != null)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 4)
      .reverse()
      .map((x) => ({ date: String(x.date), estimate: num(x.epsEstimated)!, actual: num(x.epsActual)! }));
    const upcoming = rows
      .filter((x) => num(x.epsActual) == null && String(x.date) >= today)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
    if (reported.length || upcoming)
      earnings = {
        reported,
        next: upcoming ? { date: String(upcoming.date), estimate: num(upcoming.epsEstimated) } : null,
      };
  }

  if (!ratings && !target && !earnings) return null;
  return { ratings, target, earnings, source: "Financial Modeling Prep", asOf: new Date().toISOString() };
}

export async function GET(_req: Request, { params }: { params: Promise<{ symbol: string }> }) {
  const key = process.env.FMP_API_KEY;
  if (!key) return Response.json({ error: "not_configured" }, { status: 503 });
  const { symbol } = await params;
  const ticker = FUNDAMENTALS_MAP[symbol.toUpperCase()]?.ticker;
  if (!ticker) return Response.json({ error: "not_covered" }, { status: 404 });

  const hit = cache.get(ticker);
  if (hit && Date.now() - hit.at < TTL_MS)
    return hit.data ? Response.json(hit.data) : Response.json({ error: "no_data" }, { status: 404 });

  const data = await load(ticker, key);
  cache.set(ticker, { at: Date.now(), data });
  return data
    ? Response.json(data, { headers: { "cache-control": "private, max-age=600" } })
    : Response.json({ error: "no_data" }, { status: 404 });
}
