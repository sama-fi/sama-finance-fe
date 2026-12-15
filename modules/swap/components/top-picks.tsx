"use client";

import Link from "next/link";
import { useMemo } from "react";
import { TokenLogo } from "@/components/token/token-logo";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@/components/icons/icon";
import { pct, price, shortAddress } from "@/lib/format";
import { CopyButton } from "@/modules/explorer/components/copy-button";
import { Spark } from "@/modules/market/components/spark";
import type { LiveAsset } from "@/modules/assets/types/asset";
import { useFetchChart } from "@/modules/indexer/hooks/useIndexer";
import { technical, technicalRating, type Technical } from "@/modules/rebalance/utils/signals";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { cx } from "@/utils/cx";

/** How many of the most traded stocks are looked at. One chart request covers them all. */
const POOL = 10;
const SHOWN = 2;

const LABEL = (v: number) =>
  v >= 4.5 ? "Strong buy" : v >= 3.5 ? "Buy" : v >= 2.5 ? "Hold" : v >= 1.5 ? "Sell" : "Strong sell";
const TONE: Record<string, string> = {
  "Strong buy": "text-pos",
  Buy: "text-pos",
  Hold: "text-t1",
  Sell: "text-warn",
  "Strong sell": "text-neg",
};

/** One plain line on why a stock ranks where it does. */
function reason(t: Technical): string {
  const trend = t.trend === "up" ? "Uptrend" : t.trend === "down" ? "Downtrend" : "Sideways";
  if (t.vsSma50Pct != null)
    return `${trend}, ${Math.abs(t.vsSma50Pct).toFixed(1)}% ${t.vsSma50Pct >= 0 ? "above" : "below"} its 50-day average`;
  return t.rsi14 != null ? `${trend}, RSI ${Math.round(t.rsi14)}` : trend;
}

/**
 * The two stocks with the strongest technical rating among the most traded ones, for when the live column is hidden and
 * the page would otherwise end at the swap form. The ranking is worked out here from daily prices, one vote per indicator.
 */
export function TopPicks({ assets, onPick }: { assets: LiveAsset[]; onPick: (symbol: string) => void }) {
  const pool = useMemo(
    () =>
      assets
        .filter((a) => a.kind === "stock" && a.tradable && a.price > 0)
        .sort((a, b) => b.volume24h - a.volume24h)
        .slice(0, POOL),
    [assets],
  );
  const chart = useFetchChart(
    pool.map((a) => a.symbol),
    "365",
  );

  const picks = useMemo(() => {
    const series = chart.data?.series;
    if (!series) return [];
    return pool
      .map((a) => {
        const v = series[a.symbol];
        const t =
          v && v.length >= 50
            ? technical(
                a.symbol,
                v.map(([, p]) => p),
              )
            : null;
        const rating = t ? technicalRating(t) : null;
        return t && rating && v
          ? { asset: a, t, value: rating.value, line: v.slice(-60).map(([, p]) => p) }
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .sort((a, b) => b.value - a.value || b.asset.volume24h - a.asset.volume24h)
      .slice(0, SHOWN);
  }, [chart.data, pool]);

  if (chart.isPending && pool.length)
    return (
      <section className="mt-5">
        <Skeleton className="h-5 w-28" />
        <div className="mt-3 grid grid-cols-2 gap-2.5 max-[560px]:grid-cols-1">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      </section>
    );
  if (!picks.length) return null;

  return (
    <section className="mt-5" aria-labelledby="top-picks-heading">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 id="top-picks-heading" className="text-sm font-semibold">
          Top picks
        </h2>
        <span className="text-xs text-t3">By technical rating</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2.5 max-[560px]:grid-cols-1">
        {picks.map(({ asset: a, t, value, line }) => {
          const label = LABEL(value);
          const up = a.change24h >= 0;
          return (
            <div key={a.symbol} className="flex min-w-0 flex-col rounded-2xl border border-cardbd bg-s1 p-4">
              <div className="flex items-start gap-3">
                <TokenLogo symbol={a.symbol} size={36} />
                <div className="min-w-0 flex-1 leading-tight">
                  <b className="block truncate text-[15px] font-semibold">{tokenLabel(a.symbol)}</b>
                  <span className="mt-0.5 flex items-center whitespace-nowrap text-xs text-t3">
                    {shortAddress(a.mint, 4, 4)}
                    <CopyButton value={a.mint} label={`${tokenLabel(a.symbol)} address`} />
                  </span>
                </div>
                <div className="text-right leading-tight tabular-nums">
                  <b className="block text-[15px] font-semibold whitespace-nowrap">{price(a.price)}</b>
                  <span className={cx("mt-0.5 block text-xs font-semibold", up ? "text-pos" : "text-neg")}>
                    {pct(a.change24h, 2)}
                  </span>
                </div>
              </div>
              <Spark data={line} up={line.at(-1)! >= line[0]!} className="mt-2.5 h-14 w-full" />
              <p className="mt-2 text-xs leading-snug text-t2">
                <b className={cx("font-semibold", TONE[label])}>{label}</b>
                {" · "}
                {reason(t)}
              </p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <Link
                  href={`/markets/${a.symbol}`}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap text-t2 transition hover:text-t1 focus-visible:outline-2 focus-visible:outline-ac"
                >
                  Open page
                  <Icon name="external" size={14} />
                </Link>
                <button
                  type="button"
                  onClick={() => onPick(a.symbol)}
                  className="h-8 rounded-full bg-field px-3.5 text-xs font-semibold whitespace-nowrap text-t1 transition hover:bg-hov focus-visible:outline-2 focus-visible:outline-ac"
                >
                  Swap
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 px-1 text-[11.5px] text-t3">
        Ranked from daily prices, one vote per indicator. It describes the past and is not advice or a
        forecast.
      </p>
    </section>
  );
}
