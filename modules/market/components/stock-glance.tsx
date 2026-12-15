"use client";

import { useMemo, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { price } from "@/lib/format";
import { useFetchChart } from "@/modules/indexer/hooks/useIndexer";
import { technical, technicalRating } from "@/modules/rebalance/utils/signals";
import { useCompanyFigures } from "@/modules/market/components/stock-key-stats";
import { useAnalysts } from "@/modules/market/components/stock-analysts";
import { cx } from "@/utils/cx";

export type StockTab = "overview" | "stats" | "analysis" | "company" | "news";

type Tile = { id: string; label: string; value: ReactNode; help: string; tab: StockTab };

const RATING_CLS: Record<string, string> = {
  "Strong buy": "text-pos",
  Buy: "text-pos",
  Hold: "text-t1",
  Sell: "text-warn",
  "Strong sell": "text-neg",
};
const ratingOf = (v: number) =>
  v >= 4.5 ? "Strong buy" : v >= 3.5 ? "Buy" : v >= 2.5 ? "Hold" : v >= 1.5 ? "Sell" : "Strong sell";
const pctText = (v: number) => `${v > 0 ? "+" : ""}${(Math.round(v * 10) / 10).toFixed(1)}%`;

/**
 * The few things worth knowing before anything else, in plain words. Each tile says one thing, explains it in a line,
 * and opens the tab that has the detail. A tile is left out when there is no data behind it.
 */
export function StockGlance({
  symbol,
  livePrice,
  onOpen,
}: {
  symbol: string;
  livePrice: number;
  onOpen: (t: StockTab) => void;
}) {
  const chart = useFetchChart([symbol], "365");
  const fig = useCompanyFigures(symbol).data;
  const an = useAnalysts(symbol).data;
  const t = useMemo(() => {
    const v = chart.data?.series?.[symbol];
    return v && v.length >= 50
      ? technical(
          symbol,
          v.map(([, p]) => p),
        )
      : null;
  }, [chart.data, symbol]);

  if (chart.isPending)
    return (
      <Card>
        <Skeleton className="h-6 w-36" />
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      </Card>
    );

  const tiles: Tile[] = [];
  if (t) {
    const trend = {
      up: ["Uptrend", "text-pos"],
      down: ["Downtrend", "text-warn"],
      range: ["Sideways", "text-t1"],
    }[t.trend];
    tiles.push({
      id: "trend",
      label: "Price trend",
      value: <span className={trend[1]}>{trend[0]}</span>,
      help:
        t.vsSma50Pct != null
          ? `${Math.abs(t.vsSma50Pct).toFixed(1)}% ${t.vsSma50Pct >= 0 ? "above" : "below"} its average of the last 50 days.`
          : "Compared with its recent averages.",
      tab: "analysis",
    });
    const rating = technicalRating(t);
    if (rating) {
      const label = ratingOf(rating.value);
      tiles.push({
        id: "tech",
        label: "Technical rating",
        value: <span className={RATING_CLS[label]}>{label}</span>,
        help: `From ${rating.indicators} price indicators, one vote each.`,
        tab: "analysis",
      });
    }
    if (t.vol30Pct != null) {
      const level =
        t.vol30Pct < 25
          ? ["Calm", "text-pos"]
          : t.vol30Pct < 45
            ? ["Moderate", "text-t1"]
            : ["Choppy", "text-warn"];
      tiles.push({
        id: "swing",
        label: "Price swings",
        value: <span className={level[1]}>{level[0]}</span>,
        help: `Moving about ${Math.round(t.vol30Pct)}% a year at the pace of the last 30 days.`,
        tab: "analysis",
      });
    }
  }
  if (an?.ratings)
    tiles.push({
      id: "analysts",
      label: "Analysts say",
      value: <span className={RATING_CLS[an.ratings.label]}>{an.ratings.label}</span>,
      help: `${an.ratings.analysts} analysts follow this company.`,
      tab: "analysis",
    });
  if (an?.target && livePrice > 0) {
    const move = (an.target.consensus / livePrice - 1) * 100;
    tiles.push({
      id: "target",
      label: "12-month target",
      value: price(an.target.consensus),
      help: `${pctText(move)} from today's price, the analysts' average.`,
      tab: "analysis",
    });
  }
  const pe = fig?.epsDiluted && fig.epsDiluted > 0 && livePrice > 0 ? livePrice / fig.epsDiluted : null;
  if (pe != null)
    tiles.push({
      id: "pe",
      label: "Price vs profit (P/E)",
      value: (Math.round(pe * 10) / 10).toString(),
      help: `You pay about $${Math.round(pe)} for each $1 the company earned last year.`,
      tab: "stats",
    });
  if (fig?.revenueGrowthPct != null)
    tiles.push({
      id: "growth",
      label: "Sales growth",
      value: (
        <span className={fig.revenueGrowthPct >= 0 ? "text-pos" : "text-neg"}>
          {pctText(fig.revenueGrowthPct)}
        </span>
      ),
      help: "Revenue last fiscal year against the year before.",
      tab: "company",
    });

  if (!tiles.length) return null;
  return (
    <Card>
      <h2 className="text-lg font-semibold">At a glance</h2>
      <p className="mt-0.5 mb-3 text-[13px] text-t2">
        The main things to know, in plain words. Tap one for the detail.
      </p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-2.5">
        {tiles.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => onOpen(x.tab)}
            className="group rounded-xl border border-cardbd bg-t1/[.03] p-3.5 text-left transition hover:bg-t1/[.06] focus-visible:outline-2 focus-visible:outline-ac"
          >
            <div className="text-xs text-t2">{x.label}</div>
            <div className={cx("mt-1 text-xl font-semibold tabular-nums")}>{x.value}</div>
            <div className="mt-1 text-xs leading-snug text-t3">{x.help}</div>
          </button>
        ))}
      </div>
      <p className="mt-3 text-[11.5px] text-t3">
        Worked out from price history and the company&apos;s reports. It describes the past and is not advice
        or a forecast.
      </p>
    </Card>
  );
}
