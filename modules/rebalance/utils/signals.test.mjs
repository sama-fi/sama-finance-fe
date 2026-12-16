import assert from "node:assert/strict";
import { sma, rsi, technical, technicalRating, riskRead, alignCloses } from "./signals.ts";
const close = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);

close(sma([1, 2, 3, 4, 5], 3), 4);
assert.equal(sma([1, 2], 3), null);
// RSI: only gains -> 100, only losses -> 0, flat -> 50, alternating -> near 50
assert.equal(rsi(Array.from({ length: 30 }, (_, i) => 100 + i)), 100);
assert.equal(rsi(Array.from({ length: 30 }, (_, i) => 100 - i)), 0);
assert.equal(rsi(Array(30).fill(100)), 50);
const alt = rsi(Array.from({ length: 60 }, (_, i) => 100 + (i % 2 ? 1 : 0)));
assert.ok(alt > 45 && alt < 55, String(alt));
// Wilder's published example (StockCharts): RSI of the first 14 changes of this series is 70.46
const sc = [
  44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28,
];
close(rsi(sc, 14), 70.53, 0.1);
// Trend and drawdown
const up = Array.from({ length: 220 }, (_, i) => 100 * 1.003 ** i);
const tu = technical("UP", up);
assert.equal(tu.trend, "up");
assert.ok(tu.mom30Pct > 0 && tu.drawdown90Pct === 0);
const dn = Array.from({ length: 220 }, (_, i) => 100 * 0.997 ** i);
const td = technical("DN", dn);
assert.equal(td.trend, "down");
assert.ok(td.drawdown90Pct < 0);
assert.equal(technical("X", [1, 2, 3]), null);
// Vol: constant 1% daily alternation -> 30d sd ~ 1% * sqrt(365)
const osc = Array.from({ length: 80 }, (_, i) => 100 * (i % 2 ? 1.01 : 1));
close(technical("O", osc).vol30Pct, 0.01 * Math.sqrt(365) * 100, 0.6);

// Risk shares: two uncorrelated assets, B twice as volatile -> shares 0.2 / 0.8 at equal weight
const rA = [1, -1, 1, -1],
  rB = [1, 1, -1, -1];
const build = (r, k) => {
  const out = [100];
  for (let t = 0; t < 120; t++) out.push(out.at(-1) * (1 + k * 0.01 * r[t % 4]));
  return out;
};
const rr = riskRead({ A: 0.5, B: 0.5 }, { A: build(rA, 1), B: build(rB, 2) });
close(rr.share.A, 0.2, 0.02);
close(rr.share.B, 0.8, 0.02);
close(rr.avgCorr, 0, 0.05);
// Perfectly correlated -> avgCorr 1
const rc = riskRead({ A: 0.5, B: 0.5 }, { A: build(rA, 1), B: build(rA, 1) });
close(rc.avgCorr, 1, 1e-6);
// alignCloses keeps common days only
const al = alignCloses({
  A: [
    [Date.UTC(2026, 0, 1), 1],
    [Date.UTC(2026, 0, 2), 2],
  ],
  B: [
    [Date.UTC(2026, 0, 2), 5],
    [Date.UTC(2026, 0, 3), 6],
  ],
});
assert.deepEqual(al.dates, ["2026-01-02"]);
assert.deepEqual(al.closes, { A: [2], B: [5] });
console.log("signals ok");

// Technical rating: a steady climb leans buy, a steady fall leans sell, and the counts add up to the indicators used
const ru = technicalRating(tu),
  rd = technicalRating(td);
assert.ok(ru.value > 3, String(ru.value));
assert.ok(rd.value < 3, String(rd.value));
assert.equal(
  ru.counts.reduce((a, b) => a + b, 0),
  ru.indicators,
);
assert.ok(ru.value >= 1 && ru.value <= 5);
assert.equal(
  technicalRating(
    technical(
      "S",
      Array.from({ length: 60 }, (_, i) => 100 + i),
    ),
  ) !== null,
  true,
);
console.log("technical rating ok");
