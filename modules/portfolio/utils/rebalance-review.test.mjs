import assert from "node:assert/strict";
import { test } from "node:test";
import { sizeTrades, reviewOrders, projectedGap, bandStatus } from "./rebalance-engine.ts";
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const mix = (held, target) =>
  Object.entries(held).map(([symbol, value], i) => {
    const current = (value / sum(Object.values(held))) * 100;
    return { symbol, value, current, target: target[i], diff: target[i] - current };
  });
test("a single reviewed order can restore the band, a fragile edge cannot", () => {
  const rows = mix({ NVDAX: 9500, TSLAX: 2750, AAPLX: 5750, MSFTX: 4750, USDC: 2250 }, [30, 15, 25, 20, 10]);
  const { orders } = sizeTrades(rows);
  const review = reviewOrders(rows, orders);
  assert.equal(review.repeated, true);
  assert.equal(review.recommended.order, orders[0]);
  assert.equal(review.recommended.order.usd, 1000);
  assert.equal(review.recommended.gap, 4);
  assert.ok(review.recommended.halfGap > 5);
  const edge = [{ ...orders[0], usd: 750 }];
  assert.equal(projectedGap(rows, edge), 5);
  assert.equal(reviewOrders(rows, edge).recommended, undefined);
  assert.ok(reviewOrders(rows, edge).full > 5);
});
test("hold, multiple breaches, invalid target, empty and unfunded cases", () => {
  const hold = mix({ A: 55, B: 45 }, [50, 50]);
  assert.equal(reviewOrders(hold, sizeTrades(hold).orders).recommended, undefined);
  const multi = mix({ A: 35, B: 35, C: 15, D: 15 }, [25, 25, 25, 25]);
  const result = reviewOrders(multi, sizeTrades(multi).orders);
  assert.ok(!result.repeated && result.fullEnough && !result.recommended);
  for (const rows of [
    mix({ A: 3.2, B: 3.2, C: 1.1, D: 0.5 }, [25, 25, 25, 25]),
    mix({ A: 5.6, B: 4.4 }, [50, 50]),
    mix({ A: 0, B: 0 }, [50, 50]),
    mix({ A: 20, B: 80 }, [-10, 110]),
    mix({ A: 20, B: 80 }, [25, 25]),
    mix({ A: 20, B: Infinity }, [50, 50]),
  ])
    assert.deepEqual(sizeTrades(rows).orders, []);
});
test("10,000 portfolios conserve value, never spend untracked cash and match the review", () => {
  let seed = 92;
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 10000; i++) {
    const symbols = ["A", "B", "C", "D", i % 2 ? "E" : "USDC"];
    const scale = 10 ** (random() * 6 - 1);
    const held = Object.fromEntries(symbols.map((s) => [s, random() * scale]));
    const cut = [
      0,
      ...Array.from({ length: 4 }, () => Math.floor(random() * 101)).sort((a, b) => a - b),
      100,
    ];
    const rows = mix(
      held,
      symbols.map((_, j) => cut[j + 1] - cut[j]),
    );
    const { moves, orders, cashDelta } = sizeTrades(rows);
    const after = { ...held };
    for (const { from, to, usd } of orders) {
      assert.ok(from in held && to in held && from !== to && usd >= 1);
      after[from] -= usd;
      after[to] += usd;
      assert.ok(after[from] >= -1e-8);
    }
    assert.ok(Math.abs(sum(Object.values(after)) - sum(Object.values(held))) < 1e-8);
    for (const symbol of symbols) {
      const move = moves.find((m) => m.symbol === symbol);
      const delta = symbol === "USDC" ? cashDelta : move ? move.usd * (move.side === "sell" ? -1 : 1) : 0;
      assert.ok(Math.abs(after[symbol] - held[symbol] - delta) < 1e-8);
    }
    const { recommended } = reviewOrders(rows, orders);
    if (recommended) {
      assert.ok(bandStatus(rows, 5, 0).breached);
      assert.ok(orders.includes(recommended.order));
      assert.ok(projectedGap(rows, [recommended.order], 0.01) <= 5 + 1e-10);
    }
  }
});
