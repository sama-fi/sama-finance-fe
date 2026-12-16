"use client";

import { Card } from "@/components/ui/card";
import { pct, price } from "@/lib/format";
import { cx } from "@/utils/cx";
import { HistoryChart, RangeSelect } from "@/modules/charts/components/history-chart";
import { useRange } from "@/modules/charts/hooks/useRange";
import { CANDLE_MS, candlesFromPoints, usdCandles, usdSeries } from "@/modules/charts/utils/series";
import { CandleChart } from "@/modules/charts/components/candle-chart";
import { ChartTypeToggle, type ChartKind } from "@/modules/charts/components/chart-type-toggle";
import { useFetchChart, useFetchOhlc } from "@/modules/indexer/hooks/useIndexer";
import { useMemo, useState } from "react";
import type { Stock } from "../types/market";

/** Price, 24h change and price history from CoinGecko. */
export function StockChart({ stock }: { stock: Stock }) {
  const up = stock.change24h >= 0;
  const [range, setRange] = useRange();
  const chart = useFetchChart([stock.symbol], range);
  const [kind, setKind] = useState<ChartKind>("line");
  const data = chart.data;
  const points = useMemo(() => usdSeries(data?.series ?? {}, stock.symbol), [data, stock.symbol]);
  const ohlc = useFetchOhlc([stock.symbol], range).data;
  // CoinGecko candles first; the price line bucketed into candles only stands in while those are missing.
  const candles = useMemo(() => {
    const real = ohlc ? usdCandles(ohlc.series, stock.symbol) : [];
    return real.length >= 2 ? real : candlesFromPoints(points, CANDLE_MS[range]);
  }, [ohlc, points, range, stock.symbol]);
  return (
    <Card>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="text-4xl leading-none font-semibold tracking-tight tabular-nums">
            {price(stock.price)}
          </div>
          <div className={cx("mt-2 text-sm font-semibold tabular-nums", up ? "text-pos" : "text-neg")}>
            {pct(stock.change24h)} · 24h
          </div>
        </div>
        <div className="flex items-center gap-1.5 max-sm:justify-between">
          <RangeSelect range={range} onRange={setRange} />
          <ChartTypeToggle value={kind} onChange={setKind} />
        </div>
      </div>
      {kind === "candles" && candles.length >= 2 ? (
        <div className="relative mt-4 h-80 min-w-0 overflow-hidden">
          <CandleChart candles={candles} format={price} />
        </div>
      ) : (
        <HistoryChart
          bare
          loading={chart.isLoading}
          className="mt-4"
          points={points}
          range={range}
          onRange={setRange}
          format={price}
          label={`${stock.symbol} price`}
          empty={
            chart.isPending
              ? "Loading the price history…"
              : "CoinGecko has no price history for this token yet."
          }
        />
      )}
      {chart.data?.thin?.length ? (
        <p className="mt-2 text-[11.5px] text-t3">
          Thinly traded right now: this shows the latest prices available, not a full range.
        </p>
      ) : null}
      <p className="mt-3 text-[11.5px] text-t3">
        Price history via{" "}
        <a href="https://www.coingecko.com/" target="_blank" rel="noopener noreferrer" className="underline">
          CoinGecko
        </a>
        {kind === "line" && points.length > 0 && (
          <> · Last point {new Date(points.at(-1)!.ts).toLocaleString()}</>
        )}
        {chart.isError && " · Couldn’t refresh price history"}
      </p>
    </Card>
  );
}
