// Gap Monitor: measures what Jupiter (mainnet, real xStocks mints) charges against the CoinGecko reference price.
// SAMA settles at the reference price with no protocol fee, so the gap below is the most a matched swap can save.
// It is NOT a promise: it only applies to the share that actually matches, and it is a snapshot at `fetched_at`.
//
//   node scripts/gapmon.mjs [--assets ../sama-backend-rust/assets/devnet.json] [--out public/data/gapmon.json]
//
// Nothing here is invented: every row is one Jupiter quote. A pair Jupiter cannot route is stored with a null cost.
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const assetsFile = opt("--assets", "../sama-backend-rust/assets/devnet.json");
const outFile = opt("--out", "public/data/gapmon.json");
const PRICES = process.env.PRICES_URL ?? "https://api.samafi.xyz/v1/prices";
const JUP = process.env.JUPITER_URL ?? "https://lite-api.jup.ag/swap/v1/quote";
const SIZES_USD = [1000, 10000];
const STOCKS = opt("--stocks", "NVDAX,TSLAX,AAPLX,MSFTX,GOOGLX,AMZNX,METAX,COINX").split(",");
const SLIPPAGE_BPS = 50;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const assets = JSON.parse(fs.readFileSync(assetsFile, "utf8"));
const list = Array.isArray(assets) ? assets : assets.assets;
const bySym = new Map(list.map((a) => [a.symbol, a]));
const prices = new Map(
  (await (await fetch(PRICES)).json()).data.prices.map((p) => [p.symbol, Number(p.price)]),
);

const quote = async (inMint, outMint, amount) => {
  for (let attempt = 0; attempt < 4; attempt++) {
    const url = `${JUP}?inputMint=${inMint}&outputMint=${outMint}&amount=${amount}&slippageBps=${SLIPPAGE_BPS}`;
    const res = await fetch(url).catch(() => null);
    if (res?.status === 429) {
      await sleep(2000 * (attempt + 1));
      continue;
    }
    if (!res || !res.ok) return null;
    return res.json();
  }
  return null;
};

const symbols = ["USDC", ...STOCKS].filter((s) => bySym.get(s)?.mainnet_mint && prices.get(s));
const pairs = [];
for (const s of STOCKS)
  if (symbols.includes(s)) {
    pairs.push(["USDC", s]);
  }
for (let i = 0; i < STOCKS.length; i++)
  for (let j = i + 1; j < STOCKS.length; j++)
    if (symbols.includes(STOCKS[i]) && symbols.includes(STOCKS[j])) pairs.push([STOCKS[i], STOCKS[j]]);

const rows = [];
for (const [a, b] of pairs) {
  for (const usd of SIZES_USD) {
    const A = bySym.get(a),
      B = bySym.get(b);
    const inAtoms = BigInt(Math.round((usd / prices.get(a)) * 10 ** A.decimals));
    const q = await quote(A.mainnet_mint, B.mainnet_mint, inAtoms.toString());
    let row = { from: a, to: b, usd, cost_bps: null, price_impact_pct: null, route: null };
    if (q?.outAmount) {
      const refOut = usd / prices.get(b);
      const jupOut = Number(q.outAmount) / 10 ** B.decimals;
      row = {
        ...row,
        cost_bps: Math.round((1 - jupOut / refOut) * 1e5) / 10,
        price_impact_pct: Number(q.priceImpactPct),
        route:
          (q.routePlan ?? [])
            .map((r) => r.swapInfo?.label)
            .filter(Boolean)
            .join(" > ") || null,
      };
    }
    rows.push(row);
    console.log(a.padEnd(7), b.padEnd(7), String(usd).padStart(6), row.cost_bps ?? "no route");
    await sleep(1100);
  }
}

const costs = rows
  .filter((r) => r.cost_bps !== null)
  .map((r) => r.cost_bps)
  .sort((x, y) => x - y);
const median = costs.length ? costs[Math.floor(costs.length / 2)] : null;
const out = {
  fetched_at: Date.now(),
  method:
    "Jupiter mainnet quote for the real mint pair vs CoinGecko reference price (api.samafi.xyz/v1/prices); cost_bps = 1 - jupiter_out / reference_out, in basis points, negative means Jupiter beat the reference.",
  source: { quotes: "Jupiter lite-api /swap/v1/quote", reference: "CoinGecko via SAMA prices" },
  sizes_usd: SIZES_USD,
  measured: costs.length,
  attempted: rows.length,
  median_cost_bps: median,
  rows,
};
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(`wrote ${outFile}: ${costs.length}/${rows.length} measured, median ${median} bps`);
