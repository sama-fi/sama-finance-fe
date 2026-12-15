"use client";

import { Card } from "@/components/ui/card";
import { Caption } from "@/components/ui/list-row";
import { StatGrid, type Stat } from "@/components/ui/stat-grid";
import { clockTime, compactAmount, money } from "@/lib/format";
import { HistoryChart, RangeSelect } from "@/modules/charts/components/history-chart";
import { useRange } from "@/modules/charts/hooks/useRange";
import { CandleChart } from "@/modules/charts/components/candle-chart";
import { CANDLE_MS, candlesFromPoints, pairCandles, ratioSeries } from "@/modules/charts/utils/series";
import { useMemo, useState } from "react";
import { ChartTypeToggle, type ChartKind } from "@/modules/charts/components/chart-type-toggle";
import { useFetchChart, useFetchOhlc } from "@/modules/indexer/hooks/useIndexer";
import type { IdxCircleDetail } from "@/modules/indexer/types/indexer";
import { tokenLabel } from "@/modules/swap/utils/quote";
import type { Asset } from "@/modules/swap/types/swap";

type Props = { from: Asset; to: Asset; circle: IdxCircleDetail | null | undefined; now: number };

/** Rate of the pair, its history from the prices SAMA recorded each round, and the real figures of the pair's Circle. */
export function PricePanel({ from, to, circle, now }: Props) {
  const rate = from.price > 0 && to.price > 0 ? from.price / to.price : 0;
  const [range, setRange] = useRange();
  const [kind, setKind] = useState<ChartKind>("line");
  const chart = useFetchChart([from.symbol, to.symbol], range);
  const data = chart.data;
  const points = useMemo(
    () => ratioSeries(data?.series ?? {}, from.symbol, to.symbol),
    [data, from.symbol, to.symbol],
  );
  // Real CoinGecko candles first; the price line bucketed into candles only stands in while those are missing.
  const ohlc = useFetchOhlc([from.symbol, to.symbol], range).data;
  const candles = useMemo(() => {
    const real = ohlc ? pairCandles(ohlc.series, from.symbol, to.symbol) : [];
    return real.length >= 2 ? real : candlesFromPoints(points, CANDLE_MS[range]);
  }, [ohlc, points, range, from.symbol, to.symbol]);
  const stats: Stat[] = [
    { label: "Matched 24h", value: money(circle?.volume_24h_usd ?? 0, 0) },
    { label: "Matched all time", value: money(circle?.volume_usd ?? 0, 0) },
    { label: "Rings settled", value: String(circle?.rings ?? 0) },
    { label: "Wallets", value: String(circle?.people ?? 0) },
  ];

  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <Caption>Price</Caption>
        <ChartTypeToggle value={kind} onChange={setKind} />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
        <b className="text-[clamp(22px,2.4vw,27px)] font-semibold tracking-tight whitespace-nowrap tabular-nums">
          {rate > 0
            ? `1 ${tokenLabel(from.symbol)} = ${compactAmount(rate)} ${tokenLabel(to.symbol)}`
            : "Reference price unavailable"}
        </b>
        <RangeSelect range={range} onRange={setRange} />
      </div>
      <div className="relative mt-3.5 mb-4 min-w-0">
        {kind === "candles" && candles.length >= 2 ? (
          <div className="relative h-72 min-w-0 overflow-hidden">
            <CandleChart candles={candles} format={compactAmount} />
          </div>
        ) : (
          <HistoryChart
            bare
            loading={chart.isLoading}
            points={points}
            range={range}
            onRange={setRange}
            format={compactAmount}
            label={`${from.symbol} in ${to.symbol}`}
            empty={
              chart.isPending
                ? "Loading the price history…"
                : "CoinGecko has no price history for this pair yet."
            }
          />
        )}
      </div>
      {chart.data?.thin?.length ? (
        <p className="mb-3 text-[11.5px] text-t3">
          Thinly traded right now: this shows the latest prices available, not a full range.
        </p>
      ) : null}
      <StatGrid stats={stats} />
      <div className="mt-3.5 text-[11.5px] text-t3">
        Reference price from CoinGecko · history from CoinGecko · {clockTime(now)}
      </div>
    </Card>
  );
}
