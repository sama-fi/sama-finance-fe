"use client";

import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { setTokenLabels } from "@/modules/swap/utils/quote";
import { useFetchListAsset } from "../hooks/useFetchListAsset";
import type { LiveAsset } from "../types/asset";

type AssetsApi = {
  assets: LiveAsset[];
  bySymbol: Record<string, LiveAsset>;
  byMint: Record<string, LiveAsset>;
  /** USD reference price from the API; 0 when the asset has none (never a made-up number). */
  priceOf: (symbol: string) => number;
  isLoading: boolean;
  error: Error | null;
};

const AssetsContext = createContext<AssetsApi | null>(null);

/** The asset list and prices from `GET /v1/assets`, shared by every screen so it is fetched once and kept fresh. */
export function AssetsProvider({ children }: { children: ReactNode }) {
  const q = useFetchListAsset();
  const assets = useMemo(() => q.data?.assets ?? [], [q.data]);
  useEffect(() => {
    setTokenLabels(assets.map((a) => [a.symbol, a.label]));
  }, [assets]);
  const value = useMemo<AssetsApi>(() => {
    const bySymbol = Object.fromEntries(assets.map((a) => [a.symbol, a]));
    const byMint = Object.fromEntries(assets.map((a) => [a.mint, a]));
    return { assets, bySymbol, byMint, priceOf: (s) => bySymbol[s]?.price ?? 0, isLoading: q.isPending, error: q.error };
  }, [assets, q.isPending, q.error]);
  return <AssetsContext.Provider value={value}>{children}</AssetsContext.Provider>;
}

export function useAssets(): AssetsApi {
  const ctx = useContext(AssetsContext);
  if (!ctx) throw new Error("useAssets must be used inside <AssetsProvider>");
  return ctx;
}
