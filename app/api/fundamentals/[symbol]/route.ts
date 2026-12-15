import { FUNDAMENTALS_MAP } from "@/modules/rebalance/utils/fundamentals-map";
import { parseCompanyFacts, type CompanyFacts, type Fundamentals } from "@/modules/rebalance/utils/sec-facts";

/**
 * GET /api/fundamentals/NVDAX
 *
 * Reported figures from the company's latest annual report, straight from SEC EDGAR (public, no key). The symbol must
 * be in the map, so the server never fetches an address a visitor made up. SEC asks every client to identify itself:
 * set SEC_USER_AGENT to your app name and a contact email.
 */
export const runtime = "nodejs";

const TTL = 24 * 3600_000;
const cache = new Map<string, { at: number; v: Fundamentals | null }>();

export async function GET(_req: Request, ctx: { params: Promise<{ symbol: string }> }) {
  const symbol = (await ctx.params).symbol.toUpperCase();
  const co = FUNDAMENTALS_MAP[symbol];
  if (!co) return Response.json({ error: "no_company_statements" }, { status: 404 });

  const hit = cache.get(symbol);
  if (hit && Date.now() - hit.at < TTL)
    return hit.v
      ? Response.json({ symbol, ticker: co.ticker, ...hit.v })
      : Response.json({ error: "no_data" }, { status: 404 });

  try {
    const res = await fetch(
      `https://data.sec.gov/api/xbrl/companyfacts/CIK${String(co.cik).padStart(10, "0")}.json`,
      {
        headers: { "user-agent": process.env.SEC_USER_AGENT || "sama-app" },
        signal: AbortSignal.timeout(20_000),
      },
    );
    if (!res.ok) return Response.json({ error: "sec_unavailable" }, { status: 502 });
    const v = parseCompanyFacts((await res.json()) as CompanyFacts);
    cache.set(symbol, { at: Date.now(), v });
    return v
      ? Response.json({ symbol, ticker: co.ticker, ...v })
      : Response.json({ error: "no_data" }, { status: 404 });
  } catch {
    return Response.json({ error: "sec_unavailable" }, { status: 502 });
  }
}
