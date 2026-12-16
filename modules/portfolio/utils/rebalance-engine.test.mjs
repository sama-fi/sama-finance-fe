import assert from "node:assert/strict";
import { reviewTrigger, nextQuarter, sizeTrades, bandStatus, minValueAfter } from "./rebalance-engine.ts";

const mk = (held, target) => {
  const total = Object.values(held).reduce((a, b) => a + b, 0) || 1;
  return Object.keys(target).map((symbol) => {
    const value = held[symbol] ?? 0,
      current = (value / total) * 100;
    return { symbol, value, current, target: target[symbol], diff: target[symbol] - current };
  });
};
const sum = (a) => a.reduce((s, x) => s + x, 0);

// 1. Old bug: all in NVDAX, target wants 10% USDC. Must sell NVDAX -> USDC, not "nothing to trade".
{
  const rows = mk({ NVDAX: 1000 }, { NVDAX: 90, USDC: 10 });
  const z = sizeTrades(rows);
  assert.deepEqual(
    z.orders.map((o) => [o.from, o.to, Math.round(o.usd)]),
    [["NVDAX", "USDC", 100]],
  );
  assert.equal(Math.round(z.cashDelta), 100);
}
// 2. Mixed: sells pair with buys directly, remainder through USDC; buys == sells + cash used.
{
  const rows = mk(
    { NVDAX: 5000, TSLAX: 1000, AAPLX: 2000, USDC: 2000 },
    { NVDAX: 30, TSLAX: 30, AAPLX: 30, USDC: 10 },
  );
  const z = sizeTrades(rows);
  const sold = sum(z.orders.filter((o) => o.from !== "USDC").map((o) => o.usd));
  const bought = sum(z.orders.filter((o) => o.to !== "USDC").map((o) => o.usd));
  // value conservation per asset: final value = held - sold + bought must equal target
  const final = (s) =>
    rows.find((r) => r.symbol === s).value -
    sum(z.orders.filter((o) => o.from === s).map((o) => o.usd)) +
    sum(z.orders.filter((o) => o.to === s).map((o) => o.usd));
  assert.ok(
    Math.abs(final("NVDAX") - 3000) < 1e-6 &&
      Math.abs(final("TSLAX") - 3000) < 1e-6 &&
      Math.abs(final("AAPLX") - 3000) < 1e-6 &&
      Math.abs(final("USDC") - 1000) < 1e-6,
    JSON.stringify(z.orders),
  );
  assert.ok(sold > 0 && bought > 0);
}
// 3. Cash short: cannot buy more than sales + cash held.
{
  const rows = mk({ NVDAX: 100, TSLAX: 0, USDC: 0 }, { NVDAX: 0, TSLAX: 100, USDC: 0 });
  const z = sizeTrades(rows);
  assert.equal(Math.round(z.orders[0].usd), 100);
  const rows2 = mk({ NVDAX: 500, TSLAX: 500 }, { NVDAX: 40, TSLAX: 40, USDC: 20 });
  const z2 = sizeTrades(rows2);
  for (const r of rows2) {
    const f =
      r.value -
      sum(z2.orders.filter((o) => o.from === r.symbol).map((o) => o.usd)) +
      sum(z2.orders.filter((o) => o.to === r.symbol).map((o) => o.usd));
    assert.ok(f >= -1e-9, `${r.symbol} negative ${f}`);
  }
}
// 4. Dust is dropped, and no order is invented for it.
{
  const rows = mk({ NVDAX: 500.4, TSLAX: 499.6 }, { NVDAX: 50, TSLAX: 50 });
  assert.equal(sizeTrades(rows).orders.length, 0);
}
// 5. Band: 3-pt drift is inside, 8-pt is outside; 0% target uses the 5-pt floor.
{
  assert.equal(bandStatus(mk({ NVDAX: 580, TSLAX: 420 }, { NVDAX: 50, TSLAX: 50 })).breached, false);
  assert.equal(bandStatus(mk({ NVDAX: 620, TSLAX: 380 }, { NVDAX: 50, TSLAX: 50 })).breached, true);
  assert.equal(bandStatus(mk({ NVDAX: 940, MSFTX: 60 }, { NVDAX: 100, MSFTX: 0 })).breached, true);
}
// 6. No USDC in target: both sides scaled equal, direct pair only.
{
  const z = sizeTrades(mk({ NVDAX: 700, TSLAX: 300 }, { NVDAX: 50, TSLAX: 50 }));
  assert.equal(z.orders.length, 1);
  assert.deepEqual([z.orders[0].from, z.orders[0].to], ["NVDAX", "TSLAX"]);
  assert.equal(Math.round(z.orders[0].usd), 200);
}
assert.equal(minValueAfter(1000, [{ from: "A", to: "B", usd: 100 }]), 999);
console.log("engine ok");

// Fixed 40/60 model. A price rise from 400 to 600 changes total value to 1200.
{
  const target = { NVDAX: 40, USDC: 60 };
  const rows = mk({ NVDAX: 600, USDC: 600 }, target);
  assert.equal(bandStatus(rows, 5, 0).breached, true);
  assert.deepEqual(sizeTrades(rows).orders, [{ from: "NVDAX", to: "USDC", usd: 120 }]);
  assert.equal(bandStatus(mk({ NVDAX: 450, USDC: 550 }, target), 5, 0).breached, false);
  assert.equal(bandStatus(mk({ NVDAX: 451, USDC: 549 }, target), 5, 0).breached, true);
  assert.deepEqual(sizeTrades(mk({ NVDAX: 300, USDC: 700 }, target)).orders, [
    { from: "USDC", to: "NVDAX", usd: 100 },
  ]);
  assert.deepEqual(sizeTrades(mk({ NVDAX: 480, USDC: 720 }, target)).orders, []);
}
{
  const start = Date.UTC(2026, 11, 14);
  const due = Date.UTC(2027, 0, 1);
  assert.equal(nextQuarter(start), due);
  assert.equal(reviewTrigger(false, start, 0, due - 1), "hold");
  assert.equal(reviewTrigger(false, start, 0, due), "quarterly");
  assert.equal(reviewTrigger(false, start, due, due + 1), "hold");
  assert.equal(reviewTrigger(true, start, due, due + 1), "drift");
  assert.equal(reviewTrigger(false, 0, 0, due), "hold");
}
