import assert from "node:assert/strict";
import fs from "node:fs";
import { parseCompanyFacts, peRatio } from "./sec-facts.ts";
const j = JSON.parse(
  fs.readFileSync(new URL("../backtest/fixtures/nvda-facts.json", import.meta.url), "utf8"),
);
const f = parseCompanyFacts(j);
// Figures below are NVIDIA's reported 10-K values for fiscal years ended 2025-01-26 and 2026-01-25 (SEC EDGAR).
assert.equal(f.fiscalYearEnd, "2026-01-25");
assert.equal(f.revenue, 215938000000);
assert.ok(Math.abs(f.revenueGrowthPct - (215938 / 130497 - 1) * 100) < 1e-6);
assert.equal(f.epsDiluted, 4.9);
assert.ok(Math.abs(f.epsGrowthPct - (4.9 / 2.94 - 1) * 100) < 1e-6);
assert.ok(f.netMarginPct > 0 && f.netMarginPct < 100 && f.roePct > 0 && f.ocfMarginPct > 0);
assert.equal(peRatio(98, 4.9), 20);
assert.equal(peRatio(98, -1), null);
assert.equal(parseCompanyFacts({}), null);
console.log(
  "sec-facts ok",
  JSON.stringify({
    rev: f.revenue,
    growth: +f.revenueGrowthPct.toFixed(1),
    margin: +f.netMarginPct.toFixed(1),
    roe: +f.roePct.toFixed(1),
  }),
);
