// node verify-cik.mjs : checks every CIK in utils/fundamentals-map.ts against SEC's own submissions record.
import fs from "node:fs";
const src = fs.readFileSync(new URL("../utils/fundamentals-map.ts", import.meta.url), "utf8");
const entries = [...src.matchAll(/(\w+): \{ ticker: "([A-Z.]+)", cik: (\d+) \}/g)].map((m) => ({
  symbol: m[1],
  ticker: m[2],
  cik: m[3],
}));
const ua = process.env.SEC_USER_AGENT || "sama-app-dev";
let bad = 0;
for (const e of entries) {
  const r = await fetch(`https://data.sec.gov/submissions/CIK${e.cik.padStart(10, "0")}.json`, {
    headers: { "user-agent": ua },
  });
  if (!r.ok) {
    console.log(e.symbol, "HTTP", r.status);
    bad++;
    continue;
  }
  const j = await r.json();
  const ok = (j.tickers ?? []).includes(e.ticker);
  console.log(
    ok ? "ok " : "BAD",
    e.symbol.padEnd(7),
    e.ticker.padEnd(6),
    j.name,
    ok ? "" : `(SEC tickers: ${j.tickers})`,
  );
  if (!ok) bad++;
  await new Promise((r) => setTimeout(r, 150));
}
console.log(bad ? `${bad} problem(s)` : `all ${entries.length} verified`);
process.exit(bad ? 1 : 0);
