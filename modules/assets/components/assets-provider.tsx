"use client";

import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { setTokenLabels } from "@/modules/swap/utils/quote";
import { useFetchSol, useFetchVolume } from "@/modules/indexer/hooks/useIndexer";
import { useFetchListAsset } from "../hooks/useFetchListAsset";
import type { LiveAsset } from "../types/asset";
import { tradingMetrics } from "../utils/trading-metrics";
import { NATIVE_SOL_MINT } from "@/lib/solana";

type AssetsApi = {
  assets: LiveAsset[];
  bySymbol: Record<string, LiveAsset>;
  byMint: Record<string, LiveAsset>;
  /** USD reference price from the API; 0 when the asset has none (never a made-up number). */
  priceOf: (symbol: string) => number;
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
};

const AssetsContext = createContext<AssetsApi | null>(null);

/** The asset list and prices from `GET /v1/assets`, shared by every screen so it is fetched once and kept fresh. */
export function AssetsProvider({ children }: { children: ReactNode }) {
  const q = useFetchListAsset();
  const stats = useFetchVolume(24);
  const volume = stats.isError ? undefined : stats.data;
  const sol = useFetchSol().data;
  // Volume is what settled through SAMA rings on devnet in the last 24 hours (from the indexer); all of it is matched.
  const assets = useMemo(() => {
    const metrics = tradingMetrics(volume);
    const list: LiveAsset[] = (q.data?.assets ?? []).map((a) => ({ ...a, ...metrics(a.mint) }));
    // SOL pays fees and can be sent, but it is not a SAMA market: it has a real CoinGecko price and no Circle.
    if (sol?.price && list.length)
      list.push({
        symbol: "SOL",
        label: "SOL",
        name: "Solana",
        mint: NATIVE_SOL_MINT,
        decimals: 9,
        tokenProgram: "token",
        issuer: "solana",
        kind: "cash",
        price: Number(sol.price),
        change24h: sol.change_24h_pct,
        volume24h: 0,
        matched24h: 0,
        tradable: false,
        exclusion: "SOL pays network fees and is not traded in SAMA.",
      } as LiveAsset);
    return list;
  }, [q.data, volume, sol]);
  useEffect(() => {
    setTokenLabels(assets.map((a) => [a.symbol, a.label]));
  }, [assets]);
  const value = useMemo<AssetsApi>(() => {
    const bySymbol = Object.fromEntries(assets.map((a) => [a.symbol, a]));
    const byMint = Object.fromEntries(assets.map((a) => [a.mint, a]));
    return {
      assets,
      bySymbol,
      byMint,
      priceOf: (s) => bySymbol[s]?.price ?? 0,
      isLoading: q.isPending,
      error: q.error,
      refetch: q.refetch,
    };
  }, [assets, q.isPending, q.error, q.refetch]);
  return <AssetsContext.Provider value={value}>{children}</AssetsContext.Provider>;
}

export function useAssets(): AssetsApi {
  const ctx = useContext(AssetsContext);
  if (!ctx) throw new Error("useAssets must be used inside <AssetsProvider>");
  return ctx;
}
