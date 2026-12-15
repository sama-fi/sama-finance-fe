import { test } from "node:test";
import assert from "node:assert/strict";
import { feeSavings } from "./fee-savings.ts";
import { sortCircles } from "./circles.ts";

const assets = { USDC: { mint: "cash" }, A: { mint: "a" }, B: { mint: "b" } };
const manifest = {
  cluster: "devnet",
  quote: "cash",
  fee_bps: 25,
  pools: { A: { mint: "a", pool: "one" }, B: { mint: "b", pool: "two" } },
};

test("Devnet estimates use registered pools and the net second hop", () => {
  assert.ok(Math.abs(feeSavings(manifest, assets, "A", "USDC", 1000) - 2.5) < 1e-9);
  assert.ok(Math.abs(feeSavings(manifest, assets, "A", "B", 1000) - 4.99375) < 1e-9);
  assert.equal(feeSavings(manifest, assets, "A", "C", 1000), null);
  assert.equal(feeSavings({ ...manifest, quote: "wrong" }, assets, "A", "B", 1000), null);
  assert.equal(feeSavings(undefined, assets, "A", "B", 10), null);
  assert.equal(feeSavings(manifest, assets, "A", "B", 0), 0);
});
test("sort measured savings independently, including zero and negative comparisons", () => {
  const entries = [{ savedUsd: null, estimatedFees: 50 }, { savedUsd: -2 }, { savedUsd: 0 }, { savedUsd: 3 }];
  assert.deepEqual(
    sortCircles(entries, "saved").map((x) => x.savedUsd),
    [3, 0, -2, null],
  );
});
