import type { Target } from "@/modules/portfolio/types/portfolio";
import type { RebalancePlan } from "@/modules/portfolio/utils/plan";
import {
  CASH,
  bandFor,
  type Row,
} from "@/modules/portfolio/utils/rebalance-engine";
import {
  peRatio,
  type Fundamentals,
} from "@/modules/rebalance/utils/sec-facts";
import type { RiskRead, Technical } from "@/modules/rebalance/utils/signals";

/**
 * Smart advice from the wallet's real holdings, the price history, the company's reported figures and the token's
 * market data. Everything is a rule over numbers the app has fetched; nothing is predicted. The AI layer only words
 * these facts, it never adds numbers.
 */

/** Rule of thumb: one stock holding more than this share of the stock part of a mix is concentrated. */
const CONCENTRATED_PCT = 50;
/** Holdings outside the target are only worth mentioning above this share of the wallet. */
const UNTRACKED_MIN_PCT = 3;
/** An asset contributing this share of the risk, and well above its weight, is driving the portfolio. */
const RISK_SHARE_PCT = 40;
/** Rules of thumb for the RSI and for P/E; descriptive only, they are not tuned or backtested. */
const RSI_HIGH = 70;
const RSI_LOW = 30;
const PE_RICH = 40;
/** Average correlation above this means the assets mostly move together, so rebalancing between them earns little. */
const CORR_HIGH = 0.8;
/** An order bigger than this share of the token's 24h volume may not fill in the matching round. */
const VOLUME_SHARE_PCT = 5;
/** Only look at fundamentals for assets that are at least this share of the tracked mix. */
const FUNDAMENTALS_MIN_PCT = 15;

/** From modules/rebalance/backtest/RESULTS.md (365 days, 300 random 4-stock portfolios, 30 bps per order). */
export const BACKTEST = {
  deferExtraReturnPts: 0.45,
  bandTrades: 5,
  deferTrades: 65,
} as const;

export type Untracked = { symbol: string; usd: number };

export type AssetRead = {
  symbol: string;
  tech: Technical | null;
  /** Reported figures from the latest 10-K. Null for funds, foreign filers and anything SEC does not cover. */
  fund: Fundamentals | null;
  /** Market data of the token itself (CoinGecko), in USD. */
  token: {
    marketCapUsd: number | null;
    volume24hUsd: number | null;
    change7dPct: number | null;
    change30dPct: number | null;
  } | null;
  price: number;
};

export type MarketInput = {
  assets: Record<string, AssetRead>;
  risk: RiskRead | null;
};

export type Insight = {
  id: string;
  level: "good" | "info" | "warn";
  title: string;
  detail: string;
  action?:
    | { kind: "setTarget"; label: string; target: Target }
    | { kind: "rebalance"; label: string };
};

export type Review = "quarterly" | "drift" | "hold";
export type AdvisorInput = {
  review?: Review;
  rows: Row[];
  plan: RebalancePlan;
  target: Target;
  /** Held in the wallet, tradable on SAMA, but not part of the target (so never sold). */
  untracked: Untracked[];
  /** What the price history, the filings and the token's market data say. Missing parts just produce no advice. */
  market?: MarketInput;
};

const pts = (n: number) => `${Math.round(n * 10) / 10}`;
const whole = (n: number) => `${Math.round(n)}`;
const usd = (n: number) =>
  `$${n.toLocaleString("en-US", { maximumFractionDigits: n < 100 ? 2 : 0 })}`;

/** Rounds shares to whole percents that add up to exactly `total` (largest remainder). */
export function roundShares(shares: number[], total: number): number[] {
  const floors = shares.map((s) => Math.floor(s));
  let left = total - floors.reduce((a, b) => a + b, 0);
  const order = shares
    .map((s, i) => ({ i, r: s - Math.floor(s) }))
    .sort((a, b) => b.r - a.r);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i]! += 1;
    left -= 1;
  }
  return floors;
}

/**
 * A gentler target: half of what the wallet holds now, half equal weight, over the stocks in the mix. The cash share
 * stays as the person set it. It lowers concentration while asking for about half the trades of going fully equal.
 */
export function gentlerTarget(rows: Row[], target: Target): Target | null {
  const stocks = rows.filter(
    (r) => r.symbol !== CASH && (r.current > 0 || r.target > 0),
  );
  if (stocks.length < 2) return null;
  const cashTarget = Number(target[CASH]) || 0;
  const stockTotal = 100 - cashTarget;
  const held = stocks.reduce((s, r) => s + r.value, 0);
  const raw = stocks.map(
    (r) =>
      stockTotal *
      (0.5 * (held > 0 ? r.value / held : 1 / stocks.length) +
        0.5 / stocks.length),
  );
  const wholeShares = roundShares(raw, stockTotal);
  const next: Target = { ...target };
  stocks.forEach((r, i) => (next[r.symbol] = wholeShares[i]!));
  const same = Object.keys(next).every(
    (k) => (Number(next[k]) || 0) === (Number(target[k]) || 0),
  );
  return same ? null : next;
}

/** Holds an asset at the share it has now and leaves the money it would have received in USDC. Whole percents, still summing to 100. */
export function deferBuyTarget(
  rows: Row[],
  target: Target,
  symbol: string,
): Target | null {
  const row = rows.find((r) => r.symbol === symbol);
  if (!row || symbol === CASH) return null;
  const keep = Math.max(0, Math.round(row.current));
  const freed = (Number(target[symbol]) || 0) - keep;
  if (freed <= 0) return null;
  return {
    ...target,
    [symbol]: keep,
    [CASH]: (Number(target[CASH]) || 0) + freed,
  };
}

/** The market-based rules. Each needs real data for the asset it speaks about and is skipped without it. */
function marketInsights(
  { rows, plan, target }: AdvisorInput,
  market: MarketInput,
): Insight[] {
  const out: Insight[] = [];
  const stocks = rows.filter((r) => r.symbol !== CASH);
  const stockValue = stocks.reduce((s, r) => s + r.value, 0);

  // 1. The rebalance would buy something that is falling.
  for (const t of plan.trades.filter((x) => x.side === "buy")) {
    const a = market.assets[t.symbol]?.tech;
    if (
      !a ||
      a.trend !== "down" ||
      a.mom30Pct === null ||
      a.mom30Pct >= 0 ||
      a.vsSma50Pct === null
    )
      continue;
    const deferred = deferBuyTarget(rows, target, t.symbol);
    out.push({
      id: `down-${t.symbol}`,
      level: "info",
      title: `This rebalance buys ${t.symbol} while it is falling`,
      detail: `${t.symbol} is ${pts(Math.abs(a.vsSma50Pct))}% ${a.vsSma50Pct < 0 ? "below" : "above"} its 50-day average and ${pts(a.mom30Pct)}% over 30 days. Holding the buy back is a judgement call: in our one-year backtest it added about ${BACKTEST.deferExtraReturnPts} points of return but needed ${BACKTEST.deferTrades} trades instead of ${BACKTEST.bandTrades}.`,
      action: deferred
        ? {
            kind: "setTarget",
            label: `Hold ${t.symbol} at ${whole(rows.find((r) => r.symbol === t.symbol)?.current ?? 0)}% for now`,
            target: deferred,
          }
        : undefined,
    });
  }

  // 2. Overbought buys, oversold sells.
  for (const t of plan.trades) {
    const rsi = market.assets[t.symbol]?.tech?.rsi14;
    if (rsi == null) continue;
    if (t.side === "buy" && rsi >= RSI_HIGH)
      out.push({
        id: `rsi-hi-${t.symbol}`,
        level: "info",
        title: `${t.symbol} looks stretched`,
        detail: `Its 14-day RSI is ${whole(rsi)} (above ${RSI_HIGH} is usually read as overbought) and this rebalance buys ${usd(t.usd)} of it. Waiting is optional.`,
      });
    if (t.side === "sell" && rsi <= RSI_LOW)
      out.push({
        id: `rsi-lo-${t.symbol}`,
        level: "info",
        title: `${t.symbol} looks oversold`,
        detail: `Its 14-day RSI is ${whole(rsi)} (below ${RSI_LOW} is usually read as oversold) and this rebalance sells ${usd(t.usd)} of it.`,
      });
  }

  // 3. Who drives the risk, and whether the assets move together.
  const risk = market.risk;
  if (risk) {
    const driver = stocks
      .map((r) => ({
        r,
        share: (risk.share[r.symbol] ?? 0) * 100,
        w: stockValue > 0 ? (r.value / stockValue) * 100 : 0,
      }))
      .filter((x) => x.share >= RISK_SHARE_PCT && x.share > x.w * 1.3)
      .sort((a, b) => b.share - a.share)[0];
    if (driver)
      out.push({
        id: "risk-driver",
        level: "warn",
        title: `${driver.r.symbol} is ${whole(driver.w)}% of your stocks but ${whole(driver.share)}% of the risk`,
        detail: `Over the last ${risk.days} days its moves explain most of the portfolio's swings, because it is more volatile than the rest. A smaller weight would spread the risk more evenly.`,
      });
    if (risk.avgCorr >= CORR_HIGH && risk.mostCorrelated)
      out.push({
        id: "corr",
        level: "info",
        title: "Your stocks move almost together",
        detail: `Average correlation over ${risk.days} days is ${(Math.round(risk.avgCorr * 100) / 100).toFixed(2)}; ${risk.mostCorrelated.a} and ${risk.mostCorrelated.b} are at ${(Math.round(risk.mostCorrelated.corr * 100) / 100).toFixed(2)}. Rebalancing between assets that move together earns little, so the band matters more than the schedule.`,
      });
  }

  // 4. Fundamentals of the big holdings.
  for (const r of stocks) {
    const a = market.assets[r.symbol];
    if (
      !a?.fund ||
      stockValue <= 0 ||
      (r.value / stockValue) * 100 < FUNDAMENTALS_MIN_PCT
    )
      continue;
    const f = a.fund;
    const pe = peRatio(a.price, f.epsDiluted);
    const notes: string[] = [];
    if (f.netIncome !== null && f.netIncome < 0)
      notes.push("it reported a net loss last fiscal year");
    if (f.revenueGrowthPct !== null && f.revenueGrowthPct < 0)
      notes.push(`revenue fell ${pts(Math.abs(f.revenueGrowthPct))}%`);
    if (pe !== null && pe >= PE_RICH)
      notes.push(
        `the price is ${whole(pe)} times last year's earnings, which is high by the usual rule of thumb`,
      );
    if (notes.length)
      out.push({
        id: `fund-${r.symbol}`,
        level: "info",
        title: `${r.symbol}: ${a.fund.entity ? "company figures to know" : "figures to know"}`,
        detail: `In its fiscal year ended ${f.fiscalYearEnd}, ${notes.join(" and ")}. These are reported numbers from the 10-K, not a forecast.`,
      });
  }

  // 5. Can the market absorb the orders?
  for (const o of plan.orders) {
    for (const s of [o.from, o.to]) {
      const v = market.assets[s]?.token?.volume24hUsd;
      if (s === CASH || !v || v <= 0) continue;
      const share = (o.usd / v) * 100;
      if (share >= VOLUME_SHARE_PCT)
        out.push({
          id: `liq-${s}`,
          level: "warn",
          title: `Your ${s} order is ${pts(share)}% of its daily volume`,
          detail: `${usd(o.usd)} against ${usd(v)} traded in 24 hours. Less of it may match inside SAMA, and the rest goes to Jupiter, where a big order moves the price. Splitting it over a few rounds helps.`,
        });
    }
  }
  return out;
}

export function advise(input: AdvisorInput): Insight[] {
  const { rows, plan, target, untracked, market } = input;
  const out: Insight[] = [];
  const stocks = rows.filter((r) => r.symbol !== CASH);
  const heldUsd = rows.reduce((s, r) => s + r.value, 0);

  if (heldUsd <= 0) {
    return [
      {
        id: "empty",
        level: "info",
        title: "No tracked assets in this wallet yet",
        detail:
          "Add tokens to a stock or USDC in your target, then SAMA can read the mix and advise.",
      },
    ];
  }

  const { band } = plan;
  const worst = band.worst;
  if (!plan.trades.length) {
    out.push({
      id: "status",
      level: "good",
      title: "On target",
      detail: "Every asset is where you set it. Nothing to trade.",
    });
  } else if (input.review === "quarterly") {
    out.push({
      id: "status",
      level: "warn",
      title: "Quarterly review due",
      detail: "Your scheduled review is due. Check the orders against your saved weights.",
      action: { kind: "rebalance", label: "Review rebalance" },
    });
  } else if (band.breached && worst) {
    const dir =
      (rows.find((r) => r.symbol === worst.symbol)?.diff ?? 0) > 0
        ? "under"
        : "over";
    out.push({
      id: "status",
      level: "warn",
      title: "Rebalance recommended",
      detail: `${worst.symbol} is ${pts(worst.driftPts)} points ${dir} target, past its ±${pts(worst.limitPts)} point band.`,
      action: { kind: "rebalance", label: "Review rebalance" },
    });
  } else if (worst) {
    out.push({
      id: "status",
      level: "info",
      title: "Inside your band, waiting is fine",
      detail: `The furthest asset, ${worst.symbol}, is ${pts(worst.driftPts)} points off, inside its ±${pts(worst.limitPts)} point band. Rebalancing now would make ${plan.orders.length} order${plan.orders.length === 1 ? "" : "s"}. You can wait.`,
    });
  }

  if (plan.scaledBuys) {
    out.push({
      id: "cash",
      level: "warn",
      title: "Not enough cash to buy everything",
      detail:
        "The wallet's USDC plus the sales cannot pay for all buys, so buys are reduced. Add USDC or lower the target for the stocks you buy.",
    });
  }

  const top = [...stocks].sort((a, b) => b.current - a.current)[0];
  const stockValue = stocks.reduce((s, r) => s + r.value, 0);
  const topShare = top && stockValue > 0 ? (top.value / stockValue) * 100 : 0;
  const gentler = gentlerTarget(rows, target);
  if (top && stocks.length > 1 && topShare > CONCENTRATED_PCT) {
    out.push({
      id: "concentration",
      level: "warn",
      title: `${top.symbol} is ${Math.round(topShare)}% of your stocks`,
      detail:
        "One stock drives most of the result. That is a choice, but a wider spread cuts the damage when one falls.",
      action: gentler
        ? { kind: "setTarget", label: "Use a gentler target", target: gentler }
        : undefined,
    });
  } else {
    const heavy = stocks.find((r) => r.target > CONCENTRATED_PCT);
    if (heavy)
      out.push({
        id: "target-heavy",
        level: "info",
        title: `Your target puts ${heavy.target}% in ${heavy.symbol}`,
        detail:
          "Rebalancing will keep it there. Lower it if you did not mean to lean on one stock.",
        action: gentler
          ? {
              kind: "setTarget",
              label: "Use a gentler target",
              target: gentler,
            }
          : undefined,
      });
  }

  const cash = rows.find((r) => r.symbol === CASH);
  if (cash && cash.target === 0 && cash.current >= bandFor(0)) {
    out.push({
      id: "idle-cash",
      level: "info",
      title: `${Math.round(cash.current)}% of the mix is idle USDC`,
      detail:
        "Your target holds no cash, so a rebalance will put it to work in the stocks you chose.",
    });
  }

  const walletUsd = heldUsd + untracked.reduce((s, u) => s + u.usd, 0);
  const left = untracked
    .filter(
      (u) => walletUsd > 0 && (u.usd / walletUsd) * 100 >= UNTRACKED_MIN_PCT,
    )
    .sort((a, b) => b.usd - a.usd);
  if (left.length) {
    const big = left[0]!;
    out.push({
      id: "untracked",
      level: "info",
      title: `${usd(left.reduce((s, u) => s + u.usd, 0))} sits outside your target`,
      detail: `${left.map((u) => u.symbol).join(", ")} ${left.length > 1 ? "are" : "is"} in the wallet but not in your target, so ${left.length > 1 ? "they are" : "it is"} never sold and not counted in the weights.`,
      action: {
        kind: "setTarget",
        label: `Sell ${big.symbol} (set to 0%)`,
        target: { ...target, [big.symbol]: 0 },
      },
    });
  }

  if (market) out.push(...marketInsights(input, market));

  const order = { warn: 0, info: 1, good: 2 } as const;
  if (input.review) {
    for (const note of out) if (note.action?.kind === "setTarget") delete note.action;
  }
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const n1 = (n: number | null | undefined) =>
  n == null || !Number.isFinite(n) ? null : r1(n);

/** What the AI is shown: numbers only, no wallet address. */
export type AssetFacts = {
  symbol: string;
  trend: "up" | "down" | "range" | null;
  rsi14: number | null;
  mom30Pct: number | null;
  vsSma50Pct: number | null;
  vol30Pct: number | null;
  drawdown90Pct: number | null;
  riskSharePct: number | null;
  peRatio: number | null;
  revenueGrowthPct: number | null;
  netMarginPct: number | null;
  volume24hUsd: number | null;
};

export type AdviceFacts = {
  circleSearch?: boolean;
  review?: Review;
  portfolioUsd: number;
  holdings: Array<{
    symbol: string;
    valueUsd: number;
    nowPct: number;
    targetPct: number;
    estimatedGainPct?: number | null;
  }>;
  outside: Untracked[];
  band: {
    breached: boolean;
    furthest: string | null;
    driftPts: number;
    limitPts: number;
  };
  orders: Array<{ from: string; to: string; usd: number }>;
  buysReduced: boolean;
  market: AssetFacts[];
  avgCorrelation: number | null;
  notes: string[];
};

export function adviceFacts(
  { rows, plan, untracked, market, review }: AdvisorInput,
  insights: Insight[],
): AdviceFacts {
  const facts: AssetFacts[] = market
    ? rows
        .filter((r) => r.symbol !== CASH && market.assets[r.symbol])
        .map((r) => {
          const a = market.assets[r.symbol]!;
          return {
            symbol: r.symbol,
            trend: a.tech?.trend ?? null,
            rsi14: n1(a.tech?.rsi14),
            mom30Pct: n1(a.tech?.mom30Pct),
            vsSma50Pct: n1(a.tech?.vsSma50Pct),
            vol30Pct: n1(a.tech?.vol30Pct),
            drawdown90Pct: n1(a.tech?.drawdown90Pct),
            riskSharePct:
              market.risk?.share[r.symbol] != null
                ? r1(market.risk.share[r.symbol]! * 100)
                : null,
            peRatio: n1(a.fund ? peRatio(a.price, a.fund.epsDiluted) : null),
            revenueGrowthPct: n1(a.fund?.revenueGrowthPct),
            netMarginPct: n1(a.fund?.netMarginPct),
            volume24hUsd:
              a.token?.volume24hUsd != null
                ? Math.round(a.token.volume24hUsd)
                : null,
          };
        })
    : [];
  return {
    review,
    portfolioUsd: r2(plan.portfolioUsd),
    holdings: rows.map((r) => ({
      symbol: r.symbol,
      valueUsd: r2(r.value),
      nowPct: r1(r.current),
      targetPct: r1(r.target),
    })),
    outside: untracked.map((u) => ({ symbol: u.symbol, usd: r2(u.usd) })),
    band: {
      breached: plan.band.breached,
      furthest: plan.band.worst?.symbol ?? null,
      driftPts: r1(plan.band.worst?.driftPts ?? 0),
      limitPts: r1(plan.band.worst?.limitPts ?? 0),
    },
    orders: plan.orders.map((o) => ({
      from: o.from,
      to: o.to,
      usd: r2(o.usd),
    })),
    buysReduced: plan.scaledBuys,
    market: facts,
    avgCorrelation: market?.risk ? r2(market.risk.avgCorr) : null,
    notes: insights.map((i) => `${i.title}. ${i.detail}`),
  };
}

/**
 * A target that leans on risk: the USDC share is kept as the person set it, and the rest is split so steadier stocks
 * (lower 30-day volatility) get more. Half the weight is equal-split, because one month of volatility is a noisy guess
 * and the backtest could not tune anything finer. Null when volatility is missing for any stock or nothing changes.
 */
export function suggestTarget(
  draft: Target,
  market: MarketInput | undefined,
): Target | null {
  if (!market) return null;
  const stocks = Object.keys(draft).filter((k) => k !== "USDC");
  if (stocks.length < 2) return null;
  const vols = stocks.map((s) => market.assets[s]?.tech?.vol30Pct);
  if (vols.some((v) => v == null || !(v > 0))) return null;
  const pool = 100 - (Number(draft.USDC) || 0);
  if (pool <= 0) return null;
  const inv = vols.map((v) => 1 / v!);
  const invSum = inv.reduce((a, b) => a + b, 0);
  const w = inv.map((x) => 0.5 * (x / invSum) + 0.5 / stocks.length);
  const shares = roundShares(
    w.map((x) => x * pool),
    pool,
  );
  const next: Target = { ...draft };
  stocks.forEach((s, i) => (next[s] = shares[i]!));
  return stocks.every((s) => next[s] === Number(draft[s])) ? null : next;
}
