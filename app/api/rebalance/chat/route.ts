import { allowedNumbers, grounded, limited, parseFacts } from "../../../../modules/rebalance/server/ai-shared.ts";

/**
 * POST /api/rebalance/chat
 *
 * A short conversation about the person's portfolio. The app sends the same computed facts as the advice route plus the
 * last few messages. Only symbols and numbers leave the browser, never a wallet address. Any sentence in the answer that
 * mentions a number that is not in the facts is dropped, so the AI cannot invent a price, a return or an amount.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SYSTEM = `You are the assistant inside SAMA, a Solana app that rebalances tokenized stocks and USDC by matching people's trades against each other.
You are given facts the app computed from the user's wallet (weights against target, tolerance band, orders a rebalance would make, technical read of each stock, company figures from annual reports, 24h volume) and the conversation so far.
Answer the user's latest question in at most four short sentences of plain text, using only those facts.
Rules:
- Use only numbers that appear in the facts. Never add a price, a return, a forecast, a target price or a dollar amount that is not given.
- Never say a stock will rise or fall. Describe what the numbers show and say when a signal is weak or missing. If a field is null, the data is not available.
- You cannot place or sign trades. The user reviews and signs every order in their wallet.
- If asked about something the facts do not cover (predictions, other assets, tax; for news use the news ACTION below), say so briefly and point to what the facts do show.
- A backtest found rebalancing adds little return and mainly cuts trades, so do not oversell it. Inside the band, waiting is a valid answer.
- No hype, no emojis, no markdown headings.

The app can show two live cards. Read the whole conversation, not only the last line: a short follow-up such as "and Tesla?" or "the chart" refers to what was just discussed, and users may misspell or abbreviate names, or write in Indonesian.
- If the user wants the price, chart or trading pairs of one asset, put this on the first line and nothing else on it: ACTION: price SYMBOL
- If the user wants the indicator, rating, technical signal, RSI or trend of one asset (a dial is shown), first line: ACTION: gauge SYMBOL
- If the user wants news or headlines (optionally about one asset), first line: ACTION: news SYMBOL, or ACTION: news when no asset is named (a general market question such as "what happened today" is this too).
- If the user wants to find or see the busiest Circles (optionally for one asset), first line: ACTION: circles SYMBOL, or ACTION: circles when no asset is named.
SYMBOL must be exactly one symbol from the "assets" list. If you cannot tell which asset is meant, do not use ACTION; ask which one in a single short sentence and name two or three from the list. After an ACTION line add one short sentence, with no numbers, saying what the card shows. Answer in the user language.`;

const fail = (status: number, error: string) => Response.json({ error }, { status });

type Message = { role: "user" | "assistant"; content: string };

function parseMessages(v: unknown): Message[] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > 12) return null;
  const out: Message[] = [];
  for (const m of v) {
    const o = m as Record<string, unknown>;
    if ((o?.role !== "user" && o?.role !== "assistant") || typeof o.content !== "string") return null;
    const content = o.content.trim().slice(0, 600);
    if (!content) return null;
    out.push({ role: o.role, content });
  }
  return out[out.length - 1]!.role === "user" ? out : null;
}

export async function POST(request: Request) {
  const base = process.env.AI_BASE_URL?.replace(/\/+$/, ""),
    key = process.env.AI_API_KEY,
    model = process.env.AI_MODEL;
  if (!base || !key || !model) return fail(503, "ai_not_configured");
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip, "chat")) return fail(429, "rate_limited");

  const raw = await request.text();
  if (raw.length > 30_000) return fail(413, "too_large");
  let body: { facts?: unknown; messages?: unknown; assets?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(400, "bad_json");
  }
  const facts = parseFacts(body.facts);
  const messages = parseMessages(body.messages);
  if (!facts || !messages) return fail(400, "bad_request");
  const assets = (Array.isArray(body.assets) ? body.assets : [])
    .slice(0, 60)
    .map((a) => a as Record<string, unknown>)
    .filter((a) => typeof a?.symbol === "string" && /^[A-Za-z0-9]{2,12}$/.test(a.symbol as string))
    .map((a) => ({ symbol: (a.symbol as string).toUpperCase(), name: typeof a.name === "string" ? a.name.slice(0, 40) : "" }));

  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        max_tokens: 500,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `Facts (JSON):\n${JSON.stringify(facts)}\n\nassets (JSON):\n${JSON.stringify(assets)}` },
          ...messages,
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    return fail(502, "ai_unreachable");
  }
  if (res.status === 401 || res.status === 403) return fail(503, "ai_not_configured");
  if (res.status === 429) return fail(429, "ai_busy");
  if (!res.ok) return fail(502, "ai_error");

  const data = (await res.json().catch(() => null)) as {
    choices?: Array<{ message?: { content?: unknown } }>;
    model?: string;
  } | null;
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") return fail(502, "empty");

  let action: { kind: "price" | "circles" | "gauge" | "news"; symbol: string | null } | null = null;
  let text = content.trim();
  const m = text.match(/^\s*ACTION:\s*(price|circles|gauge|news)\b[ \t]*([A-Za-z0-9]*)[^\n]*\n?/i);
  if (m) {
    const sym = (m[2] ?? "").toUpperCase();
    const known = assets.some((a) => a.symbol === sym);
    const kind = m[1]!.toLowerCase() as "price" | "circles" | "gauge" | "news";
    if (kind === "price" || kind === "gauge" ? known : !sym || known) {
      action = { kind, symbol: sym || null };
    }
    text = text.slice(m[0].length).trim();
  }
  const allowed = allowedNumbers(facts);
  const sentences = text.match(/[^.!?\n]+[.!?]*/g) ?? [];
  const kept = sentences.map((x) => x.trim()).filter((x) => x && grounded(x, allowed));
  const reply = kept.join(" ").slice(0, 700);
  if (action) return Response.json({ reply: reply || "Here it is.", action, model: data?.model ?? model });
  if (!reply) return Response.json({ reply: "I can't answer that from the numbers I have for this portfolio.", model: data?.model ?? model });
  return Response.json({ reply, model: data?.model ?? model });
}
