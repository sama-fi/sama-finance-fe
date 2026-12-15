"use client";

import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { useFetchChart } from "@/modules/indexer/hooks/useIndexer";
import * as idx from "@/modules/indexer/utils/api";
import type { AssetRead, MarketInput } from "@/modules/rebalance/utils/advisor";
import { FUNDAMENTALS_MAP } from "@/modules/rebalance/utils/fundamentals-map";
import type { Fundamentals } from "@/modules/rebalance/utils/sec-facts";
import { alignCloses, riskRead, technical } from "@/modules/rebalance/utils/signals";
import { CASH, type Row } from "@/modules/portfolio/utils/rebalance-engine";

async function fetchFundamentals(symbol: string, signal?: AbortSignal): Promise<Fundamentals | null> {
  const res = await fetch(`/api/fundamentals/${encodeURIComponent(symbol)}`, { signal });
  if (!res.ok) return null;
  return (await res.json()) as Fundamentals;
}

/**
 * Reads the market for the stocks in the mix: a year of daily prices (technical signals, risk shares, correlation),
 * the token's market data from the indexer, and the company's reported figures from its annual report. Whatever
 * cannot be fetched is left out; nothing is filled in.
 */
export function useMarketRead(
  rows: Row[],
  priceOf: (s: string) => number,
): { market: MarketInput | undefined; loading: boolean } {
  const symbols = useMemo(
    () =>
      rows
        .filter((r) => r.symbol !== CASH && (r.value > 0 || r.target > 0))
        .map((r) => r.symbol)
        .slice(0, 14),
    [rows],
  );
  const chart = useFetchChart(symbols, "365");
  const coins = useQueries({
    queries: symbols.map((s) => ({
      queryKey: ["rebalance-coin", s],
      queryFn: ({ signal }: { signal: AbortSignal }) => idx.getCoin(s, signal),
      select: (r: Awaited<ReturnType<typeof idx.getCoin>>) => r.data,
      staleTime: 300_000,
      retry: false,
    })),
  });
  const funds = useQueries({
    queries: symbols
      .filter((s) => s in FUNDAMENTALS_MAP)
      .map((s) => ({
        queryKey: ["rebalance-fundamentals", s],
        queryFn: ({ signal }: { signal: AbortSignal }) => fetchFundamentals(s, signal),
        staleTime: 3_600_000,
        retry: false,
      })),
  });

  const series = chart.data?.series;
  const coinKey = coins.map((c) => c.dataUpdatedAt).join(",");
  const fundKey = funds.map((c) => c.dataUpdatedAt).join(",");

  const market = useMemo<MarketInput | undefined>(() => {
    const assets: Record<string, AssetRead> = {};
    const fundOf = new Map(
      symbols.filter((s) => s in FUNDAMENTALS_MAP).map((s, i) => [s, funds[i]?.data ?? null] as const),
    );
    symbols.forEach((symbol, i) => {
      const v = series?.[symbol];
      const coin = coins[i]?.data;
      const c = coin && "market_cap_usd" in coin ? coin : null;
      assets[symbol] = {
        symbol,
        tech: v
          ? technical(
              symbol,
              v.map(([, p]) => p),
            )
          : null,
        fund: fundOf.get(symbol) ?? null,
        token: c
          ? {
              marketCapUsd: c.market_cap_usd,
              volume24hUsd: c.volume_24h_usd,
              change7dPct: c.change_7d_pct,
              change30dPct: c.change_30d_pct,
            }
          : null,
        price: priceOf(symbol),
      };
    });
    const stockRows = rows.filter((r) => r.symbol !== CASH && r.value > 0 && series?.[r.symbol]);
    const stockValue = stockRows.reduce((s, r) => s + r.value, 0);
    const { closes } = alignCloses(Object.fromEntries(stockRows.map((r) => [r.symbol, series![r.symbol]!])));
    const risk =
      stockValue > 0
        ? riskRead(Object.fromEntries(stockRows.map((r) => [r.symbol, r.value / stockValue])), closes)
        : null;
    return { assets, risk };
    // `funds` and `coins` change by identity every render; their data timestamps stand in for them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, symbols, rows, priceOf, coinKey, fundKey]);

  return {
    market,
    loading: chart.isPending || coins.some((c) => c.isPending) || funds.some((f) => f.isPending),
  };
}
