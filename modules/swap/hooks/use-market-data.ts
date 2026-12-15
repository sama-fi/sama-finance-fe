"use client";

import { useMemo } from "react";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { useOpeningSoon } from "@/modules/circles/hooks/useOpeningSoon";
import { useRoundWindow } from "@/modules/order/hooks/useRoundWindow";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
export function useMarketData() {
  const { assets, bySymbol, isLoading, error, refetch } = useAssets();
  const { balanceOf } = usePortfolio();
  const tradable = useRoundWindow().data?.tradable;
  const opening = useOpeningSoon();
  const listed = useMemo(
    () => (tradable ? assets.filter((a) => tradable.includes(a.symbol)) : assets.filter((a) => a.tradable)),
    [assets, tradable],
  );
  return { assets: listed, bySymbol, balance: balanceOf, openingSoon: opening, isLoading, error, refetch };
}
