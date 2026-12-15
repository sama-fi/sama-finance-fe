import { test } from "node:test";
import assert from "node:assert/strict";
import { tradingMetrics, matchShare } from "./trading-metrics.ts";

test("legacy volume only supplies USD and fills, never an implied 100%", () => {
  const row = tradingMetrics({ items: [{ mint: "X", volume_usd: 90, fills: 2 }] })("X");
  assert.equal(row.matched24h, 90);
  assert.equal(row.fills24h, 2);
  assert.equal(matchShare(row), null);
  assert.equal(tradingMetrics()("X").fills24h, undefined);
});
test("the denominator uses submitted orders from the same priced rounds", () => {
  const metrics = tradingMetrics({
    items: [],
    orders: [
      { mint: "X", submitted_usd: 100, matched_usd: 70, fills: 2 },
      { mint: "Z", submitted_usd: 20, matched_usd: 0, fills: 0 },
    ],
  });
  assert.equal(matchShare(metrics("X")), "70.0%");
  assert.equal(matchShare(metrics("Z")), "0.0%");
  assert.equal(matchShare(metrics("unknown")), null);
  assert.equal(matchShare({ submitted24h: 10, matched24h: 11 }), null);
});
