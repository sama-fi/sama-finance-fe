/**
 * Reads SEC "company facts" (XBRL) into a few plain numbers from the latest annual report (10-K).
 * These are reported figures, not estimates. Valuation (P/E) is left to the caller, who has the live price.
 */

type Fact = { start?: string; end: string; val: number; form: string; fp?: string; filed: string };
type Concept = { units: Record<string, Fact[]> };
export type CompanyFacts = { entityName?: string; facts?: { "us-gaap"?: Record<string, Concept> } };

export type Fundamentals = {
  entity: string;
  /** End date of the fiscal year the figures cover, and when it was filed. */
  fiscalYearEnd: string;
  filed: string;
  revenue: number | null;
  revenueGrowthPct: number | null;
  netIncome: number | null;
  netMarginPct: number | null;
  epsDiluted: number | null;
  epsGrowthPct: number | null;
  equity: number | null;
  roePct: number | null;
  operatingCashFlow: number | null;
  ocfMarginPct: number | null;
};

const REVENUE = [
  "Revenues",
  "RevenueFromContractWithCustomerExcludingAssessedTax",
  "RevenueFromContractWithCustomerIncludingAssessedTax",
  "SalesRevenueNet",
];
const DAY = 86_400_000;

/** Full-year facts from 10-Ks, one per fiscal year end (the latest filing wins), newest first. */
function annual(concept: Concept | undefined, unit: string, instant = false): Fact[] {
  const all = concept?.units[unit] ?? [];
  const byEnd = new Map<string, Fact>();
  for (const f of all) {
    if (f.form !== "10-K") continue;
    if (!instant) {
      const days = f.start ? (Date.parse(f.end) - Date.parse(f.start)) / DAY : 0;
      if (days < 340 || days > 380) continue;
    }
    const cur = byEnd.get(f.end);
    if (!cur || f.filed > cur.filed) byEnd.set(f.end, f);
  }
  return [...byEnd.values()].sort((a, b) => (a.end < b.end ? 1 : -1));
}

const pct = (a: number | null | undefined, b: number | null | undefined) =>
  a != null && b != null && b !== 0 ? ((a - b) / Math.abs(b)) * 100 : null;

export function parseCompanyFacts(j: CompanyFacts): Fundamentals | null {
  const g = j.facts?.["us-gaap"];
  if (!g) return null;
  const revName = REVENUE.map((n) => ({ n, a: annual(g[n], "USD") })).sort((x, y) =>
    (y.a[0]?.end ?? "").localeCompare(x.a[0]?.end ?? ""),
  )[0];
  const rev = revName?.a ?? [];
  const ni = annual(g.NetIncomeLoss, "USD");
  const eps = annual(g.EarningsPerShareDiluted, "USD/shares");
  const eq = annual(g.StockholdersEquity, "USD", true);
  const ocf = annual(g.NetCashProvidedByUsedInOperatingActivities, "USD");
  const latest = rev[0] ?? ni[0] ?? eps[0];
  if (!latest) return null;
  const at = (a: Fact[], end: string) => a.find((f) => f.end === end)?.val ?? null;
  const prevEnd = rev[1]?.end;
  const revenue = at(rev, latest.end),
    netIncome = at(ni, latest.end),
    epsDiluted = at(eps, latest.end),
    equity = at(eq, latest.end),
    operatingCashFlow = at(ocf, latest.end);
  return {
    entity: j.entityName ?? "",
    fiscalYearEnd: latest.end,
    filed: latest.filed,
    revenue,
    revenueGrowthPct: prevEnd ? pct(revenue, at(rev, prevEnd)) : null,
    netIncome,
    netMarginPct: revenue && netIncome != null ? (netIncome / revenue) * 100 : null,
    epsDiluted,
    epsGrowthPct: prevEnd ? pct(epsDiluted, at(eps, prevEnd)) : null,
    equity,
    roePct: netIncome != null && equity ? (netIncome / equity) * 100 : null,
    operatingCashFlow,
    ocfMarginPct: revenue && operatingCashFlow != null ? (operatingCashFlow / revenue) * 100 : null,
  };
}

/** Price over last fiscal year's diluted EPS. Null when EPS is missing or not positive: a loss has no meaningful P/E. */
export const peRatio = (price: number, eps: number | null): number | null =>
  eps != null && eps > 0 && price > 0 ? price / eps : null;
