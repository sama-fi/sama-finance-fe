// Run: node --experimental-strip-types modules/overview/utils/rebalance-effect.test.mjs
import assert from "node:assert/strict";
import { rebalanceEffect } from "./rebalance-effect.ts";

const price = (m) => (s) => m[s] ?? 0;
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

// Gave 1 A (now 120) for 2 B (now 70 each): received 140, gave up 120.
let e = rebalanceEffect([{ a: "A", b: "B", qty: 1, out: 2, usd: 100, n: 1 }], price({ A: 120, B: 70 }));
near(e.effectUsd, 20);
near(e.keptUsd, 120);
near(e.heldUsd, 140);
near(e.effectPct, (20 / 120) * 100);
assert.equal(e.count, 1);
near(e.volumeUsd, 100);

// A losing swap is negative, not hidden.
e = rebalanceEffect([{ a: "A", b: "B", qty: 1, out: 1, usd: 100, n: 1 }], price({ A: 100, B: 80 }));
near(e.effectUsd, -20);
assert.ok(e.effectPct < 0);

// Two pairs add up; per-asset results sum to the total and are sorted gain first.
e = rebalanceEffect(
  [
    { a: "A", b: "USDC", qty: 1, out: 100, usd: 100, n: 3 },
    { a: "USDC", b: "A", qty: 100, out: 1, usd: 100, n: 2 },
  ],
  price({ A: 110, USDC: 1 }),
);
assert.equal(e.count, 5);
near(e.effectUsd, 100 - 110 + (110 - 100));
near(e.volumeUsd, 200);
near(
  e.byAsset.reduce((s, x) => s + x.usd, 0),
  e.effectUsd,
);

e = rebalanceEffect([{ a: "A", b: "B", qty: 1, out: 2, usd: 100, n: 1 }], price({ A: 120, B: 70 }));
assert.deepEqual(
  e.byAsset.map((x) => x.symbol),
  ["B", "A"],
);

// A pair with an unpriced asset counts toward volume and count but not toward the effect.
e = rebalanceEffect([{ a: "A", b: "GONE", qty: 1, out: 1, usd: 50, n: 4 }], price({ A: 100 }));
assert.equal(e.unpriced, 4);
near(e.effectUsd, 0);
assert.equal(e.effectPct, null);
near(e.volumeUsd, 50);
assert.equal(e.count, 4);

// Bad numbers are skipped; an empty wallet is all zeros.
e = rebalanceEffect(
  [
    { a: "A", b: "B", qty: NaN, out: 1, usd: 10, n: 1 },
    { a: "A", b: "B", qty: 1, out: 1, usd: -5, n: 1 },
  ],
  price({ A: 1, B: 1 }),
);
assert.equal(e.count, 0);
e = rebalanceEffect([], price({}));
assert.equal(e.count, 0);
assert.equal(e.effectPct, null);
assert.deepEqual(e.byAsset, []);
console.log("rebalance effect tests passed");
