import assert from "node:assert/strict";
import { test } from "node:test";
import { validateReference, validateSales, closedRound } from "./guards.ts";
test("only the original closed batch releases a pending sale after reload", () => {
  const bytes = new Uint8Array(17);
  new DataView(bytes.buffer).setBigUint64(8, 42n, true);
  for (const state of [0, 1, 2, 3, 4, 5, 6]) {
    bytes[16] = state;
    assert.equal(closedRound(bytes, 42), state === 3 || state === 5);
    assert.equal(closedRound(bytes, 41), false);
  }
  assert.equal(closedRound(bytes.slice(0, 15), 42), false);
});
test("block duplicate sell accounts, including aliases, before signing", () => {
  const assets = {
    A: { mint: "a", tradable: true },
    B: { mint: "b", tradable: true },
    C: { mint: "a", tradable: true },
  };
  const first = { from: "A", to: "B", usd: 100 };
  validateSales([first], assets, () => 1);
  for (const second of [first, { ...first, from: "C" }, { ...first, to: "C" }, { ...first, to: "X" }])
    assert.throws(() => validateSales([first, second], assets, () => 1));
  assert.throws(() => validateSales([first], assets, () => NaN));
});
test("fresh reference checks fail closed", () => {
  const prices = [
    { symbol: "A", price: "100" },
    { symbol: "B", price: "1" },
  ];
  const check = (overrides) =>
    validateReference(
      { stale: false, age_ms: 50, fetched_at: 50000, prices, ...overrides },
      "A",
      "B",
      { sell: 100, buy: 1 },
      50100,
    );
  check({});
  for (const overrides of [
    { stale: true },
    { age_ms: 31000 },
    { fetched_at: 0 },
    { prices: [] },
    { prices: [...prices, prices[1]] },
    { prices: [{ symbol: "A", price: "99" }, prices[1]] },
  ])
    assert.throws(() => check(overrides));
});
