// node run-partial.mjs   (Node 22+)
// Does moving only the assets that broke their band, and only part of the way, beat the shipped full rebalance?
// Cost points: 0 bps (order matched inside SAMA) and 45 bps (the median Jupiter cost measured by scripts/gapmon.mjs).
// Variants are fixed in advance and judged on both halves of the year, so nothing here is tuned to one half.
import fs from "node:fs";
import { simulate, metrics } from "./simulate.ts";

const data = JSON.parse(fs.readFileSync(new URL("./prices.json", import.meta.url), "utf8"));
const dates = data.dates;
const names = Object.keys(data.series).filter((s) => dates.every((d) => data.series[s][d] > 0));
const prices = Object.fromEntries(names.map((s) => [s, dates.map((d) => data.series[s][d])]));
const N = dates.length;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
let seed = 12345;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
function randomTarget() {
  const pool = [...names];
  const pick = [];
  while (pick.length < 4) pick.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  const w = pick.map(() => 0.5 + rnd());
  const sum = w.reduce((a, b) => a + b, 0);
  const whole = w.map((x) => Math.floor((x / sum) * 90));
  whole[0] += 90 - whole.reduce((a, b) => a + b, 0);
  const t = Object.fromEntries(pick.map((s, i) => [s, whole[i]]));
  t.USDC = 10;
  return t;
}
const targets = Array.from({ length: 300 }, randomTarget);
const run = (policy, costBps, from, days) =>
  targets.map((target) => {
    const p = Object.fromEntries(
      Object.keys(target)
        .filter((s) => s !== "USDC")
        .map((s) => [s, prices[s]]),
    );
    return metrics(simulate({ prices: p, target, policy, costBps, days, from }));
  });

const variants = [
  ["buy & hold", { kind: "hold" }],
  ["band 5/20 full (shipped)", { kind: "band", absPts: 5, rel: 0.2 }],
  ["band, breached only, full", { kind: "band-partial", absPts: 5, rel: 0.2, share: 1, onlyBreached: true }],
  [
    "band, breached only, half",
    { kind: "band-partial", absPts: 5, rel: 0.2, share: 0.5, onlyBreached: true },
  ],
  ["band, all assets, half", { kind: "band-partial", absPts: 5, rel: 0.2, share: 0.5, onlyBreached: false }],
];
const windows = [
  ["full year", 0, N],
  ["first half", 0, Math.floor(N / 2)],
  ["second half", Math.floor(N / 2), N],
];

for (const cost of [0, 45])
  for (const [wl, from, days] of windows) {
    console.log(`\n=== ${wl}, ${cost} bps per order, ${targets.length} portfolios ===`);
    const hold = run(variants[0][1], cost, from, days);
    for (const [label, policy] of variants) {
      const ms = run(policy, cost, from, days);
      const f = (k) => mean(ms.map((m) => m[k]));
      const dR = mean(ms.map((m, i) => m.totalReturnPct - hold[i].totalReturnPct));
      console.log(
        `${label.padEnd(28)} ret ${f("totalReturnPct").toFixed(2).padStart(7)}%  vol ${f("volPct").toFixed(1).padStart(5)}%  sharpe ${f("sharpe").toFixed(2).padStart(6)}  turnover ${f("turnoverX").toFixed(2).padStart(5)}x  rebal ${f("rebalances").toFixed(1).padStart(5)}  vs hold ${dR.toFixed(2).padStart(6)} pts`,
      );
    }
  }
