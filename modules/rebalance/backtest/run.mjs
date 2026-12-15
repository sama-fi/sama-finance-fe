// node run.mjs   (Node 22+, runs the TypeScript simulator directly)
import fs from "node:fs";
import { simulate, metrics } from "./simulate.ts";

const data = JSON.parse(fs.readFileSync(new URL("./prices.json", import.meta.url), "utf8"));
const dates = data.dates;
const names = Object.keys(data.series).filter((s) => dates.every((d) => data.series[s][d] > 0));
const prices = Object.fromEntries(names.map((s) => [s, dates.map((d) => data.series[s][d])]));
const N = dates.length;
console.log(
  `data: ${names.length} stocks, ${N} days ${dates[0]}..${dates.at(-1)}; buy&hold return of each stock: median ${med(names.map((s) => (prices[s][N - 1] / prices[s][0] - 1) * 100)).toFixed(1)}%\n`,
);

function med(a) {
  const b = [...a].sort((x, y) => x - y);
  return b[Math.floor(b.length / 2)];
}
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

const sma = (arr, t, n) => {
  if (t < n - 1) return null;
  let s = 0;
  for (let i = t - n + 1; i <= t; i++) s += arr[i];
  return s / n;
};
const downtrend = (p) => (sym, t) => {
  const a = p[sym];
  const m = sma(a, t, 50);
  return m !== null && a[t] < m && t >= 30 && a[t] / a[t - 30] - 1 < 0;
};
const deepDown = (p) => (sym, t) => {
  const a = p[sym];
  const m = sma(a, t, 50);
  return m !== null && a[t] < m && t >= 30 && a[t] / a[t - 30] - 1 < -0.15;
};

function run(policyFor, costBps, from = 0, days = N) {
  return targets.map((target) => {
    const p = Object.fromEntries(
      Object.keys(target)
        .filter((s) => s !== "USDC")
        .map((s) => [s, prices[s]]),
    );
    return metrics(simulate({ prices: p, target, policy: policyFor(p), costBps, days, from }));
  });
}
const row = (label, ms, base) => {
  const f = (k) => mean(ms.map((m) => m[k]));
  const dR = base ? mean(ms.map((m, i) => m.totalReturnPct - base[i].totalReturnPct)) : 0;
  const dS = base ? mean(ms.map((m, i) => m.sharpe - base[i].sharpe)) : 0;
  const wins = base
    ? (ms.filter((m, i) => m.totalReturnPct > base[i].totalReturnPct).length / ms.length) * 100
    : 0;
  console.log(
    `${label.padEnd(26)} ret ${f("totalReturnPct").toFixed(2).padStart(7)}%  vol ${f("volPct").toFixed(1).padStart(5)}%  sharpe ${f("sharpe").toFixed(2).padStart(6)}  maxDD ${f("maxDrawdownPct").toFixed(1).padStart(6)}%  turnover ${f("turnoverX").toFixed(2).padStart(5)}x  rebal ${f("rebalances").toFixed(1).padStart(5)}  | vs ref: dRet ${dR.toFixed(2).padStart(6)} dSharpe ${dS.toFixed(2).padStart(5)} win ${wins.toFixed(0)}%`,
  );
};

for (const cost of [0, 10, 30, 50]) {
  console.log(
    `\n=== full year, cost ${cost} bps per order, ${targets.length} random portfolios (ref = buy&hold) ===`,
  );
  const hold = run(() => ({ kind: "hold" }), cost);
  row("buy & hold", hold, hold);
  for (const d of [1, 7, 30])
    row(
      `calendar every ${d}d`,
      run(() => ({ kind: "calendar", everyDays: d }), cost),
      hold,
    );
  for (const [a, r] of [
    [5, 0.2],
    [3, 0.1],
    [8, 0.3],
    [10, 0.5],
  ])
    row(
      `band ${a}pt/${r * 100}%`,
      run(() => ({ kind: "band", absPts: a, rel: r }), cost),
      hold,
    );
  row(
    "band 5/20 + defer (dn)",
    run((p) => ({ kind: "band-defer", absPts: 5, rel: 0.2, skip: downtrend(p) }), cost),
    hold,
  );
  row(
    "band 5/20 + defer (deep)",
    run((p) => ({ kind: "band-defer", absPts: 5, rel: 0.2, skip: deepDown(p) }), cost),
    hold,
  );
}

// Train / test: pick the band on the first half, judge it on the second half, at 30 bps.
const half = Math.floor(N / 2);
const grid = [];
for (const a of [2, 3, 5, 8, 10, 15]) for (const r of [0, 0.1, 0.2, 0.3, 0.5]) grid.push([a, r]);
console.log(`\n=== train (days 0-${half}) -> test (days ${half}-${N}), 30 bps, objective = mean Sharpe ===`);
const scores = grid.map(([a, r]) => ({
  a,
  r,
  s: mean(run(() => ({ kind: "band", absPts: a, rel: r }), 30, 0, half).map((m) => m.sharpe)),
}));
scores.sort((x, y) => y.s - x.s);
console.log(
  "train top 5:",
  scores
    .slice(0, 5)
    .map((x) => `${x.a}/${x.r * 100}% (${x.s.toFixed(2)})`)
    .join("  "),
);
console.log(
  "default 5/20 rank on train:",
  scores.findIndex((x) => x.a === 5 && x.r === 0.2) + 1,
  "of",
  scores.length,
);
const best = scores[0];
const holdT = run(() => ({ kind: "hold" }), 30, half);
row("TEST buy & hold", holdT, holdT);
row(
  "TEST weekly",
  run(() => ({ kind: "calendar", everyDays: 7 }), 30, half),
  holdT,
);
row(
  "TEST band 5/20 (default)",
  run(() => ({ kind: "band", absPts: 5, rel: 0.2 }), 30, half),
  holdT,
);
row(
  `TEST band ${best.a}/${best.r * 100}% (train best)`,
  run(() => ({ kind: "band", absPts: best.a, rel: best.r }), 30, half),
  holdT,
);
