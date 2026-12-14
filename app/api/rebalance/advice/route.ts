import { book } from "../../../../modules/circles/utils/interest-book.ts";
import type { Ticket } from "@/modules/circles/utils/interest";
import { env } from "../../../../lib/env.ts";
import type {
  AdviceFacts,
  AssetFacts,
} from "@/modules/rebalance/utils/advisor";

/**
 * POST /api/rebalance/advice
 *
 * Puts words to the facts the app already computed (weights, band, orders, price trend, company figures). It talks to
 * an OpenAI-compatible gateway (AI_BASE_URL, AI_API_KEY, AI_MODEL), all server-side. Only symbols and numbers arrive
 * here, never a wallet address, and any sentence that mentions a number that is not in the facts is thrown away, so the
 * AI cannot invent a price, a return or an amount.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VERDICTS = [
  "rebalance_now",
  "wait",
  "adjust_target",
  "add_cash",
] as const;
type Verdict = (typeof VERDICTS)[number];

export type AdviceReply = {
  verdict: Verdict;
  headline: string;
  reasons: string[];
  caution: string | null;
  target: Record<string, number> | null;
  model: string;
  ticket?: Ticket;
};

const COMMON = `You are the advice voice inside SAMA, a Solana app that rebalances tokenized stocks and USDC by matching people's trades against each other.
You are given facts the app computed from the user's wallet: weights against target, a tolerance band, the orders a rebalance would make, a technical read of each stock's price history (trend, RSI, momentum, volatility, drawdown, share of portfolio risk), the company's reported figures from its annual report (P/E on last year's EPS, revenue growth, net margin), and the token's 24h volume.
Write a short recommendation about the STRUCTURE of the portfolio: drift from target, the band, concentration, risk, correlation, liquidity, and whether trading now is worth it. Weigh the technical and fundamental facts as context for timing and sizing, not as a promise.
Rules:
- Use only numbers that appear in the facts. Never add a price, a return, a forecast, a target price, a percentage that is not given, or a dollar amount that is not given.
- Never say a stock will rise or fall. Describe what the numbers show ("below its 50-day average", "P/E is high by rule of thumb"), and say when a signal is weak or missing.
- The band is the research default (rebalance only when an asset leaves its band); inside the band, waiting is a valid answer. A backtest found rebalancing adds little return and mainly cuts trades, so do not oversell it.
- If a field is null, the data is not available; do not guess it.
- Plain English, no hype, no emojis. Each reason is one sentence. At most 3 reasons.
`;
const SYSTEM = COMMON + `target: a suggested new target for the whole portfolio, covering EXACTLY the symbols listed in holdings (USDC included), as whole percents that add up to 100. Suggest one when the facts show a clear reason (concentration, a dominant share of risk, high correlation, too little or too much cash); otherwise null. Do not move any symbol more than 15 points from its current targetPct, and say in the reasons why each big move is made.
Reply with ONLY a JSON object, no markdown, in this shape:
{"verdict":"rebalance_now|wait|adjust_target|add_cash","headline":"<=90 characters","reasons":["..."],"caution":"one sentence or null","target":{"SYMBOL":percent} or null}
verdict: rebalance_now = the band is breached and the orders look sensible; wait = inside the band or the signals argue for patience; adjust_target = the target itself looks concentrated, risky or leaves assets outside it; add_cash = buys had to be reduced for lack of USDC.`;

const FIXED_SYSTEM = COMMON + `
The saved allocation is fixed. Never suggest a different target. Return target null.
Review "quarterly" is due regardless of the band. "drift" means the limit was exceeded. For "hold" or empty orders, use wait.
Explain which overweight asset funds which underweight asset using only the given orders. Describe technical and fundamental evidence by symbol when available. Price movement alone does not establish profit.
Return only JSON {"verdict":"rebalance_now|wait|add_cash","headline":"short summary","reasons":["..."],"caution":null,"target":null}.`;

const CIRCLE_SYSTEM = FIXED_SYSTEM + `
For Circle discovery, also return "orderIndex", the zero-based index of ONE existing order to prioritize if verdict is rebalance_now, otherwise null. Choose using allocation drift, estimated unrealized gain or loss from indexed purchases when present, momentum, company figures and liquidity. Explain the selected pair in the headline. Missing gain is unknown. Never claim a partner exists. Distinguish distance from target from excess beyond the limit.`;

const SYMBOL = /^[A-Za-z0-9.]{1,12}$/;
const num = (v: unknown, max = 1e13): number | null =>
  typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= max ? v : null;
const numOrNull = (v: unknown, max = 1e13): number | null =>
  v === null || v === undefined ? null : num(v, max);
const text = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.length <= max ? v : null;
const arr = (v: unknown, max: number): unknown[] | null =>
  Array.isArray(v) && v.length <= max ? v : null;
const bad = (): never => {
  throw new Error("bad");
};
const need = <T>(v: T | null): T => (v === null ? bad() : v);

/** Accepts only the exact shape of AdviceFacts, with sizes capped. Returns null for anything else. */
function parseFacts(body: unknown): AdviceFacts | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  try {
    const holdings = need(arr(b.holdings, 24)),
      outside = need(arr(b.outside, 24)),
      orders = need(arr(b.orders, 48)),
      notes = need(arr(b.notes, 16)),
      market = need(arr(b.market, 24));
    const band = b.band as Record<string, unknown> | undefined;
    if (
      !band ||
      typeof band.breached !== "boolean" ||
      typeof b.buysReduced !== "boolean"
    )
      return null;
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
  (s.match(/\d[\d,]*\.?\d*/g) ?? [])
    .map((m) => Number(m.replace(/,/g, "")))
    .filter(Number.isFinite);

/** Numbers present in the facts (and in the symbols' digits, such as "50" in "50-day" which the notes carry). */
const allowedNumbers = (facts: AdviceFacts): number[] =>
  (JSON.stringify(facts).match(/-?\d+\.?\d*/g) ?? []).map(Number);

/** A number in the AI's text is allowed when it is in the facts (up to rounding), a tiny count such as "2 orders", or one of the fixed windows named in the facts. */
const WINDOWS = new Set([14, 30, 50, 90, 200, 365]);
const grounded = (s: string, allowed: number[]): boolean =>
  numbersIn(s).every(
    (n) =>
      (Number.isInteger(n) && n <= 3) ||
      WINDOWS.has(n) ||
      allowed.some(
        (a) => Math.abs(a - n) <= 0.51 || Math.abs(Math.abs(a) - n) <= 0.51,
      ),
  );

/** The AI's target, kept only when it names exactly the held symbols, adds to 100 and no share moves more than 20 points. */
function validTarget(
  t: unknown,
  facts: AdviceFacts,
): Record<string, number> | null {
  if (!t || typeof t !== "object" || Array.isArray(t)) return null;
  const o = t as Record<string, unknown>;
  if (Object.keys(o).length !== facts.holdings.length) return null;
  const out: Record<string, number> = {};
  for (const h of facts.holdings) {
    const v = o[h.symbol];
    if (
      typeof v !== "number" ||
      !Number.isInteger(v) ||
      v < 0 ||
      v > 100 ||
      Math.abs(v - h.targetPct) > 20
    )
      return null;
    out[h.symbol] = v;
  }
  if (Object.values(out).reduce((a, b) => a + b, 0) !== 100) return null;
  return facts.holdings.every((h) => out[h.symbol] === h.targetPct)
    ? null
    : out;
}

/** The first {...} object in the reply, tolerating a markdown fence or a sentence around it. */
function extractJson(s: string): unknown {
  const start = s.indexOf("{"),
    end = s.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(s.slice(start, end + 1));
  } catch {
    return null;
  }
}

// Small per-instance limiter: this endpoint spends the operator's AI budget.
const hits = new Map<string, { n: number; reset: number }>();
const LIMIT = 8;
const WINDOW_MS = 60_000;
function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.reset < now) {
    hits.set(ip, { n: 1, reset: now + WINDOW_MS });
    if (hits.size > 5000)
      for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    return false;
  }
  h.n += 1;
  return h.n > LIMIT;
}

const fail = (status: number, error: string) =>
  Response.json({ error }, { status });

export async function POST(request: Request) {
  const base = process.env.AI_BASE_URL?.replace(/\/+$/, ""),
    key = process.env.AI_API_KEY,
    model = process.env.AI_MODEL;
  if (!base || !key || !model) return fail(503, "ai_not_configured");
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return fail(429, "rate_limited");

  const raw = await request.text();
  if (raw.length > 24_000) return fail(413, "too_large");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(400, "bad_json");
  }
  const facts = parseFacts(body);
  if (!facts) return fail(400, "bad_facts");

  const discovery = facts.circleSearch && facts.review && env.cluster === "devnet";
  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        max_tokens: 1200,
        messages: [
          { role: "system", content: discovery ? CIRCLE_SYSTEM : facts.review ? FIXED_SYSTEM : SYSTEM },
          { role: "user", content: `Facts (JSON):\n${JSON.stringify(facts)}` },
        ],
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    return fail(502, "ai_unreachable");
  }
  if (res.status === 401 || res.status === 403)
    return fail(503, "ai_not_configured");
  if (res.status === 429) return fail(429, "ai_busy");
  if (!res.ok) return fail(502, "ai_error");

  const data = (await res.json().catch(() => null)) as {
    choices?: Array<{ message?: { content?: unknown } }>;
    model?: string;
  } | null;
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") return fail(502, "empty");
  const parsed = extractJson(content) as (Partial<AdviceReply> & { orderIndex?: number }) | null;
  if (
    !parsed ||
    !parsed.verdict ||
    !VERDICTS.includes(parsed.verdict) ||
    typeof parsed.headline !== "string" ||
    !Array.isArray(parsed.reasons)
  )
    return fail(502, "bad_output");

  if (facts.review && (parsed.verdict === "adjust_target" || parsed.target != null ||
    (parsed.verdict === "rebalance_now" && (facts.review === "hold" || !facts.orders.length))))
    return fail(502, "bad_output");
  const target = validTarget(parsed.target, facts);
  const allowed = [
    ...allowedNumbers(facts),
    ...(target ? Object.values(target) : []),
  ];
  const reasons = parsed.reasons
    .filter(
      (r): r is string =>
        typeof r === "string" && r.length <= 320 && grounded(r, allowed),
    )
    .slice(0, 3);
  if (!reasons.length || !grounded(parsed.headline, allowed))
    return fail(502, "ungrounded");
  const caution =
    typeof parsed.caution === "string" && grounded(parsed.caution, allowed)
      ? parsed.caution
      : null;
  const reply: AdviceReply = {
    verdict: parsed.verdict,
    headline: parsed.headline.slice(0, 140),
    reasons,
    caution,
    target,
    model: data?.model ?? model,
  };
  if (discovery && reply.verdict === "rebalance_now") {
    const index = facts.orders.length === 1 ? 0 : parsed.orderIndex;
    if (index == null || !Number.isInteger(index)) return fail(502, "bad_output");
    const order = facts.orders[index];
    if (!order) return fail(502, "bad_output");
    const sell = facts.holdings.find((h) => h.symbol === order.from);
    const buy = facts.holdings.find((h) => h.symbol === order.to);
    if (sell && buy && sell.nowPct > sell.targetPct && buy.nowPct < buy.targetPct && sell.valueUsd >= order.usd) {
      reply.ticket = book.issue(order, Date.now());
    }
  }
  return Response.json(reply);
}
