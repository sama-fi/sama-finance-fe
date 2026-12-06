"use client";

import { useMemo } from "react";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import type { OpeningCircle, RecentMatch } from "@/modules/market/constants/pairs";
import type { Asset, PairStats } from "@/modules/swap/types/swap";

/** Everything the swap screen reads from outside. One seam, so a new data source touches only this file. */
export type MarketData = {
  assets: Asset[];
  bySymbol: Record<string, Asset>;
  balance: (symbol: string) => number;
  pairStats: (a: string, b: string) => PairStats;
  recentMatches: (a: string, b: string, now: number) => RecentMatch[];
  openingSoon: OpeningCircle[];
};

/** Matching statistics need the indexer; until it serves them every pair reports "none" and zeros, never invented activity. */
const NO_STATS: PairStats = { status: "none", people: 0, agents: 0, matched24h: 0, swapsMatched: 0, avgSavedPct: 0, waitSeconds: 0 };

/** `null` while the API has not answered, so the screen shows an honest loading or error state. */
export function useMarketData(): MarketData | null {
  const { assets, bySymbol } = useAssets();
  const { balanceOf } = usePortfolio();
  return useMemo(() => (assets.length === 0 ? null : { assets, bySymbol, balance: balanceOf, pairStats: () => NO_STATS, recentMatches: () => [], openingSoon: [] }), [assets, bySymbol, balanceOf]);
}
