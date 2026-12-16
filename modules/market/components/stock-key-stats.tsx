"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton, SkeletonLines } from "@/components/ui/skeleton";
import { price } from "@/lib/format";
import { useFetchChart, useFetchCoin } from "@/modules/indexer/hooks/useIndexer";
import { FUNDAMENTALS_MAP } from "@/modules/rebalance/utils/fundamentals-map";
import type { Fundamentals } from "@/modules/rebalance/utils/sec-facts";
import { technical, technicalRating } from "@/modules/rebalance/utils/signals";
import { ConsensusGauge } from "@/components/ui/consensus-gauge";
import { cx } from "@/utils/cx";

const usd = (v: number) =>
  "$" + new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(v);
const pct = (v: number, sign = true) =>
  `${sign && v > 0 ? "+" : ""}${(Math.round(v * 100) / 100).toFixed(2)}%`;
const tone = (v: number) => (v > 0 ? "text-pos" : v < 0 ? "text-neg" : "");

/** The reported figures of the company behind a token, from its latest annual report. Null for funds and foreign filers. */
export function useCompanyFigures(symbol: string) {
  const covered = symbol.toUpperCase() in FUNDAMENTALS_MAP;
  return useQuery({
    queryKey: ["rebalance-fundamentals", symbol.toUpperCase()],
    enabled: covered,
    staleTime: 3_600_000,
    retry: false,
    queryFn: async ({ signal }): Promise<Fundamentals | null> => {
      const res = await fetch(`/api/fundamentals/${encodeURIComponent(symbol)}`, { signal });
      return res.ok ? ((await res.json()) as Fundamentals) : null;
    },
  });
}

type Cell = { label: string; value: ReactNode; hint?: string };

/** Drops the entries that have no data (false, null or undefined). */
const keep = <T,>(a: Array<T | false | null | undefined>): T[] => a.filter((x): x is T => !!x);

function Grid({ cells }: { cells: Cell[] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-x-6">
      {cells.map((c) => (
        <div key={c.label} className="border-t border-cardbd py-3.5">
          <div className="text-[13px] text-t2">{c.label}</div>
          <div className="mt-1 text-lg font-semibold tabular-nums">{c.value}</div>
          {c.hint && <div className="mt-0.5 text-xs leading-snug text-t3">{c.hint}</div>}
        </div>
      ))}
    </div>
  );
}

/** The numbers people look for first on a stock page, each from a source we can name. Anything without data is left out, not filled in. */
export function StockKeyStats({ symbol, livePrice }: { symbol: string; livePrice: number }) {
  const coinQ = useFetchCoin(symbol);
  const coin = coinQ.data;
  const chart = useFetchChart([symbol], "365");
  const fig = useCompanyFigures(symbol).data;
  const closes = chart.data?.series?.[symbol]?.map(([, p]) => p) ?? [];
  const lo = closes.length >= 30 ? Math.min(...closes) : null;
  const hi = closes.length >= 30 ? Math.max(...closes) : null;
  const pe = fig?.epsDiluted && fig.epsDiluted > 0 && livePrice > 0 ? livePrice / fig.epsDiluted : null;

  if (!coin && (chart.isPending || coinQ.isPending))
    return (
      <Card>
        <Skeleton className="h-6 w-32" />
        <SkeletonLines lines={5} className="mt-4" />
      </Card>
    );

  const cells = keep<Cell>([
    coin?.market_cap_usd != null && {
      label: "Market cap",
      value: usd(coin.market_cap_usd),
      hint: "Of the token, across every chain it trades on (CoinGecko)",
    },
    coin?.volume_24h_usd != null && {
      label: "Volume (24h)",
      value: usd(coin.volume_24h_usd),
      hint: "All markets (CoinGecko)",
    },
    coin?.low_24h != null &&
      coin.high_24h != null && {
        label: "Day's range",
        value: `${price(coin.low_24h)} – ${price(coin.high_24h)}`,
      },
    lo != null &&
      hi != null && {
        label: "1-year range",
        value: `${price(lo)} – ${price(hi)}`,
        hint: "Lowest and highest daily close of the last 365 days",
      },
    pe != null && {
      label: "P/E ratio",
      value: (Math.round(pe * 10) / 10).toString(),
      hint: "Price divided by last fiscal year's diluted EPS",
    },
    fig?.epsDiluted != null && {
      label: "EPS (last fiscal year)",
      value: `$${fig.epsDiluted.toFixed(2)}`,
      hint: `Diluted, fiscal year ended ${fig.fiscalYearEnd}`,
    },
    coin?.fdv_usd != null && { label: "Fully diluted value", value: usd(coin.fdv_usd) },
    coin?.circulating_supply != null && {
      label: "Circulating supply",
      value: new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(
        coin.circulating_supply,
      ),
    },
    coin?.change_7d_pct != null && {
      label: "7 days",
      value: <span className={tone(coin.change_7d_pct)}>{pct(coin.change_7d_pct)}</span>,
    },
    coin?.change_30d_pct != null && {
      label: "30 days",
      value: <span className={tone(coin.change_30d_pct)}>{pct(coin.change_30d_pct)}</span>,
    },
    coin?.change_1y_pct != null && {
      label: "1 year",
      value: <span className={tone(coin.change_1y_pct)}>{pct(coin.change_1y_pct)}</span>,
    },
    coin?.ath_usd != null && { label: "All-time high", value: price(coin.ath_usd) },
  ]);

  if (!cells.length) return null;
  return (
    <Card>
      <h2 className="mb-2 text-lg font-semibold">Stock stats</h2>
      <Grid cells={cells} />
      <p className="mt-2 text-[11.5px] text-t3">
        Prices and market data: CoinGecko, for the token. P/E and EPS: the company&apos;s latest annual report
        (SEC). A stat is left out when there is no data for it.
      </p>
    </Card>
  );
}

/** The company's own results from its latest annual report, as reported. */
export function StockFinancials({ symbol }: { symbol: string }) {
  const q = useCompanyFigures(symbol);
  const f = q.data;
  if (!(symbol.toUpperCase() in FUNDAMENTALS_MAP)) return null;
  if (q.isPending)
    return (
      <Card>
        <Skeleton className="h-6 w-40" />
        <SkeletonLines lines={4} className="mt-4" />
      </Card>
    );
  if (!f) return null;
  const grow = (v: number | null) =>
    v == null ? undefined : <span className={tone(v)}>{pct(v)} vs prior year</span>;
  const rows = keep<{ label: string; value: string; sub?: ReactNode }>([
    f.revenue != null && { label: "Revenue", value: usd(f.revenue), sub: grow(f.revenueGrowthPct) },
    f.netIncome != null && {
      label: "Net income",
      value: usd(f.netIncome),
      sub: f.netMarginPct != null ? `${pct(f.netMarginPct, false)} of revenue` : undefined,
    },
    f.epsDiluted != null && {
      label: "Earnings per share",
      value: `$${f.epsDiluted.toFixed(2)}`,
      sub: grow(f.epsGrowthPct),
    },
    f.operatingCashFlow != null && {
      label: "Operating cash flow",
      value: usd(f.operatingCashFlow),
      sub: f.ocfMarginPct != null ? `${pct(f.ocfMarginPct, false)} of revenue` : undefined,
    },
    f.roePct != null && { label: "Return on equity", value: pct(f.roePct, false) },
  ]);
  if (!rows.length) return null;
  return (
    <Card>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">Company financials</h2>
        <span className="text-xs text-t3">
          {f.entity} · year ended {f.fiscalYearEnd}
        </span>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-x-6">
        {rows.map((r) => (
          <div key={r.label} className="border-t border-cardbd py-3.5">
            <div className="text-[13px] text-t2">{r.label}</div>
            <div className="mt-1 text-lg font-semibold tabular-nums">{r.value}</div>
            {r.sub && <div className="mt-0.5 text-xs text-t3">{r.sub}</div>}
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11.5px] text-t3">
        Reported in the 10-K filed {f.filed}, source SEC. These are past results, not a forecast.
      </p>
    </Card>
  );
}

const TREND = {
  up: { label: "Uptrend", cls: "text-pos" },
  down: { label: "Downtrend", cls: "text-warn" },
  range: { label: "Sideways", cls: "text-t2" },
} as const;

/** What the price history says, worked out here from daily closes. Not an analyst rating and not a forecast. */
export function StockSignals({ symbol }: { symbol: string }) {
  const chart = useFetchChart([symbol], "365");
  const t = useMemo(() => {
    const v = chart.data?.series?.[symbol];
    return v && v.length >= 20
      ? technical(
          symbol,
          v.map(([, p]) => p),
        )
      : null;
  }, [chart.data, symbol]);
  if (chart.isPending)
    return (
      <Card>
        <Skeleton className="h-6 w-32" />
        <SkeletonLines lines={4} className="mt-4" />
      </Card>
    );
  if (!t) return null;
  const rating = technicalRating(t);
  const rsi = t.rsi14;
  const rsiRead =
    rsi == null
      ? null
      : rsi >= 70
        ? "Overbought by the usual rule of thumb"
        : rsi <= 30
          ? "Oversold by the usual rule of thumb"
          : "Neither stretched up nor down";
  return (
    <Card>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">Price signals</h2>
        <span className="text-xs text-t3">From {t.days} daily closes</span>
      </div>
      {rating && (
        <div className="border-t border-cardbd py-5">
          <div className="mb-2 text-[13px] text-t2">Technical rating ({rating.indicators} indicators)</div>
          <ConsensusGauge className="mx-auto" value={rating.value} counts={rating.counts} />
        </div>
      )}
      {rsi != null && (
        <div className="border-t border-cardbd py-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[13px] text-t2">Momentum (RSI, 14 days)</span>
            <b className="text-lg font-semibold tabular-nums">{Math.round(rsi)}</b>
          </div>
          <div
            className="relative mt-2.5 h-2 rounded-full bg-t1/10"
            role="img"
            aria-label={`RSI ${Math.round(rsi)} of 100`}
          >
            <i className="absolute inset-y-0 left-[30%] w-px bg-t3" />
            <i className="absolute inset-y-0 left-[70%] w-px bg-t3" />
            <i
              className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-s1 bg-t1"
              style={{ left: `${Math.min(100, Math.max(0, rsi))}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-[11.5px] text-t3">
            <span>Oversold below 30</span>
            <span>{rsiRead}</span>
            <span>Overbought above 70</span>
          </div>
        </div>
      )}
      <Grid
        cells={keep<Cell>([
          {
            label: "Trend",
            value: <span className={TREND[t.trend].cls}>{TREND[t.trend].label}</span>,
            hint: "Price against its 50 and 200 day averages",
          },
          t.vsSma50Pct != null && {
            label: "Vs 50-day average",
            value: <span className={tone(t.vsSma50Pct)}>{pct(t.vsSma50Pct)}</span>,
          },
          t.mom30Pct != null && {
            label: "30-day move",
            value: <span className={tone(t.mom30Pct)}>{pct(t.mom30Pct)}</span>,
          },
          t.vol30Pct != null && {
            label: "Volatility (30d)",
            value: `${Math.round(t.vol30Pct)}%`,
            hint: "Annualised, from the last 30 daily moves",
          },
          t.drawdown90Pct != null && {
            label: "Below 90-day high",
            value: (
              <span className={cx(t.drawdown90Pct < -10 && "text-warn")}>{pct(t.drawdown90Pct, false)}</span>
            ),
          },
        ])}
      />
      <p className="mt-2 text-[11.5px] text-t3">
        Worked out here from price history with standard formulas; each indicator gets one vote. This is not
        an analyst rating, it describes the past and does not predict the price.
      </p>
    </Card>
  );
}
