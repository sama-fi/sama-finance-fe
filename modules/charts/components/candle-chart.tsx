"use client";

import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  createChart,
  type CandlestickData,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef } from "react";
import type { Candle } from "../utils/series";

const css = (name: string, fallback: string) =>
  typeof document === "undefined"
    ? fallback
    : getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

/** Digits after the point: enough that a rate like 0.3273 and a price like 1,284.50 both read cleanly. */
const digits = (p: number) => (p >= 100 ? 2 : p >= 1 ? 4 : p >= 0.01 ? 5 : 8);

/**
 * Candlestick chart on TradingView's open-source `lightweight-charts`: pan and zoom with the mouse, a crosshair with
 * the open/high/low/close of the candle under it, a price scale and a time axis. Fills its parent.
 */
export function CandleChart({ candles, format }: { candles: Candle[]; format?: (v: number) => string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el || !candles.length) return;
    const t3 = css("--t3", "#8b8b8b"),
      grid = css("--cardbd", "#2a2a2a");
    const up = css("--pos", "#3dd68c"),
      down = css("--neg", "#f6465d");
    const last = candles[candles.length - 1]!.close;
    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: t3,
        fontSize: 11,
        attributionLogo: false,
      },
      grid: { vertLines: { color: "transparent" }, horzLines: { color: grid } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.08 } },
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 2 },
      crosshair: { mode: CrosshairMode.Normal },
      localization: format ? { priceFormatter: format } : undefined,
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: up,
      downColor: down,
      borderUpColor: up,
      borderDownColor: down,
      wickUpColor: up,
      wickDownColor: down,
      priceFormat: { type: "price", precision: digits(last), minMove: 1 / 10 ** digits(last) },
    });
    series.setData(
      candles.map((c): CandlestickData => ({
        time: c.t as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      })),
    );
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [candles, format]);

  return <div ref={host} className="absolute inset-0" role="img" aria-label="Candlestick price chart" />;
}
