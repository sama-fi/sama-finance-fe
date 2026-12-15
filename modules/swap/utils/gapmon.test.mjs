// node modules/swap/utils/gapmon.test.mjs   (Node 22+)
import assert from "node:assert/strict";
import { gapFor, planGap } from "./gapmon.ts";

const snap = {
  fetched_at: 1,
  method: "",
  sizes_usd: [1000, 10000],
  measured: 4,
  attempted: 4,
  median_cost_bps: 0,
  rows: [
    { from: "USDC", to: "NVDAX", usd: 1000, cost_bps: 20, price_impact_pct: 0, route: null },
    { from: "USDC", to: "NVDAX", usd: 10000, cost_bps: 40, price_impact_pct: 0, route: null },
    { from: "USDC", to: "TSLAX", usd: 1000, cost_bps: -5, price_impact_pct: 0, route: null },
    { from: "USDC", to: "AAPLX", usd: 1000, cost_bps: null, price_impact_pct: null, route: null },
  ],
};

// Held flat outside the measured sizes, and the pair is found in either direction.
assert.equal(gapFor(snap, "USDC", "NVDAX", 500)?.bps, 20);
assert.equal(gapFor(snap, "NVDAX", "USDC", 50000)?.bps, 40);
// Between the sizes the reading is interpolated on a log scale: the geometric midpoint is halfway.
assert.ok(Math.abs(gapFor(snap, "USDC", "NVDAX", Math.sqrt(1000 * 10000))?.bps - 30) < 1e-9);
// A pair that was not measured, or could not be routed, has no reading.
assert.equal(gapFor(snap, "USDC", "AAPLX", 1000), null);
assert.equal(gapFor(snap, "USDC", "MSFTX", 1000), null);
assert.equal(gapFor(undefined, "USDC", "NVDAX", 1000), null);
assert.equal(gapFor(snap, "USDC", "NVDAX", 0), null);

// A plan counts only measured, positive costs; a negative gap adds nothing and unmeasured orders are not guessed.
const p = planGap(snap, [
  { from: "USDC", to: "NVDAX", usd: 1000 },
  { from: "USDC", to: "TSLAX", usd: 1000 },
  { from: "USDC", to: "MSFTX", usd: 1000 },
]);
assert.equal(p.total, 3);
assert.equal(p.covered, 2);
assert.ok(Math.abs(p.costUsd - 2) < 1e-9);
console.log("gapmon tests passed");
