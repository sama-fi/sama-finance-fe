"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useSession } from "@/components/wallet/session-context";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { PORTFOLIO_QUERY_KEY, useFetchWalletBalances } from "@/modules/portfolio/hooks/useFetchWalletBalances";
import { DEFAULT_TARGET, type Activity, type Balances, type Target } from "@/modules/portfolio/types/portfolio";

type PortfolioApi = {
  balances: Balances;
  /** History needs the indexer (`GET /v1/activity`); empty until then rather than invented. */
  activities: Activity[];
  target: Target;
  setTarget: (t: Target) => void;
  balanceOf: (symbol: string) => number;
  /** Reference price in USD from the API. */
  priceOf: (symbol: string) => number;
  /** Re-reads the wallet from the chain, for after a transaction lands. */
  refresh: () => void;
  isLoading: boolean;
  /** Total value of everything held, in USD. */
  totalUsd: number;
};

const PortfolioContext = createContext<PortfolioApi | null>(null);

/** Balances come from the wallet on chain (RPC), prices from the API. Nothing here is a fixture. */
export function PortfolioProvider({ children }: { children: ReactNode }) {
  const { address } = useSession();
  const { byMint, priceOf } = useAssets();
  const queryClient = useQueryClient();
  const balancesQuery = useFetchWalletBalances(address);
  const [target, setTarget] = useState<Target>(DEFAULT_TARGET);

  const balances = useMemo<Balances>(() => {
    const out: Balances = {};
    for (const [mint, amount] of Object.entries(balancesQuery.data ?? {})) {
      const asset = byMint[mint];
      if (asset) out[asset.symbol] = (out[asset.symbol] ?? 0) + amount;
    }
    return out;
  }, [balancesQuery.data, byMint]);

  const refresh = useCallback(() => void queryClient.invalidateQueries({ queryKey: [PORTFOLIO_QUERY_KEY.BALANCES] }), [queryClient]);

  const value = useMemo<PortfolioApi>(() => {
    const totalUsd = Object.entries(balances).reduce((s, [sym, amt]) => s + amt * priceOf(sym), 0);
    return { balances, activities: [], target, setTarget, balanceOf: (s) => balances[s] ?? 0, priceOf, refresh, isLoading: !!address && balancesQuery.isPending, totalUsd };
  }, [balances, target, priceOf, refresh, address, balancesQuery.isPending]);

  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}

export function usePortfolio(): PortfolioApi {
  const ctx = useContext(PortfolioContext);
  if (!ctx) throw new Error("usePortfolio must be used inside <PortfolioProvider>");
  return ctx;
}
