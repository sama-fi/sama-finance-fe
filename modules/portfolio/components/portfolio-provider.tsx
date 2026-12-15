"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useSession } from "@/components/wallet/session-context";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { useFaucetInfo } from "@/modules/faucet/hooks/useClaimFaucet";
import { describeTxError } from "@/lib/tx-error";
import { useFetchActivity, useFetchChainTxs, useFetchPoolSwaps } from "@/modules/indexer/hooks/useIndexer";
import {
  PORTFOLIO_QUERY_KEY,
  useFetchWalletBalances,
} from "@/modules/portfolio/hooks/useFetchWalletBalances";
import { useWalletStream } from "@/modules/portfolio/hooks/useWalletStream";
import {
  DEFAULT_TARGET,
  type Activity,
  type Balances,
  type Target,
} from "@/modules/portfolio/types/portfolio";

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
  balanceError: boolean;
  refreshing: boolean;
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
  const activityQuery = useFetchActivity(address);
  const chainTxs = useFetchChainTxs(address).data;
  const faucetHistory = useFaucetInfo(address).data?.history;
  // Wallet transactions that are not SAMA fills may be swaps through a Meteora pool: read the newest ones to tell.
  const indexedSigs = useMemo(
    () => new Set([...(activityQuery.data ?? []).map((a) => a.sig), ...(faucetHistory ?? []).map((h) => h.sig)]),
    [activityQuery.data, faucetHistory],
  );
  const candidateSigs = useMemo(
    () =>
      (chainTxs ?? [])
        .filter((t) => !t.err && t.confirmed && !indexedSigs.has(t.sig))
        .slice(0, 15)
        .map((t) => t.sig),
    [chainTxs, indexedSigs],
  );
  const poolSwaps = useFetchPoolSwaps(address, candidateSigs).data;
  const [target, setTargetState] = useState<Target>(DEFAULT_TARGET);
  // The target is the person's own choice of assets and shares; it is kept in this browser, per wallet.
  const targetKey = address ? `sama-target:${address}` : null;
  useEffect(() => {
    if (!targetKey) return;
    try {
      const raw = window.localStorage.getItem(targetKey);
      setTargetState(raw ? (JSON.parse(raw) as Target) : DEFAULT_TARGET);
    } catch {
      setTargetState(DEFAULT_TARGET);
    }
  }, [targetKey]);
  const setTarget = useCallback(
    (t: Target) => {
      setTargetState(t);
      if (targetKey) window.localStorage.setItem(targetKey, JSON.stringify(t));
    },
    [targetKey],
  );

  const balances = useMemo<Balances>(() => {
    const out: Balances = {};
    for (const [mint, amount] of Object.entries(balancesQuery.data ?? {})) {
      const asset = byMint[mint];
      if (asset) out[asset.symbol] = (out[asset.symbol] ?? 0) + amount;
    }
    return out;
  }, [balancesQuery.data, byMint]);

  const activities = useMemo<Activity[]>(() => {
    // Test tokens from the faucet are not SAMA transactions, so the indexer never sees them; the faucet keeps its own list.
    const received: Activity[] = (faucetHistory ?? []).map((h) => ({
      id: `faucet-${h.sig}-${h.symbol}`,
      kind: "faucet" as const,
      ts: h.ts,
      amount: h.amount,
      symbol: h.symbol,
      sig: h.sig,
    }));
    const swaps: Activity[] = (activityQuery.data ?? []).map((a) => ({
      id: a.id,
      kind: "swap" as const,
      ts: a.ts,
      from: [a.sell_symbol, a.give_ui] as [string, number],
      to: [a.buy_symbol, a.receive_ui] as [string, number],
      orderAmount: a.order_amount_ui,
      sig: a.sig,
      circleId: a.circle,
      circleName: `${a.sell_symbol} · ${a.buy_symbol}`,
      savedUsd: a.saved_usd ?? null,
    }));
    const known = new Set([...swaps, ...received].map((a) => ("sig" in a ? a.sig : "")));
    const onChain: Activity[] = (chainTxs ?? [])
      .filter((t) => !known.has(t.sig))
      .map((t): Activity => {
        const legs = Object.entries(poolSwaps?.[t.sig]?.deltas ?? {})
          .flatMap(([mint, delta]) => (byMint[mint] ? [{ symbol: byMint[mint].symbol, delta }] : []))
          .sort((x, y) => x.delta - y.delta);
        const sold = legs[0],
          bought = legs[legs.length - 1];
        if (sold && bought && sold.delta < 0 && bought.delta > 0)
          return {
            id: `tx-${t.sig}`,
            kind: "swap",
            ts: t.ts,
            from: [sold.symbol, -sold.delta],
            to: [bought.symbol, bought.delta],
            sig: t.sig,
            circleId: null,
            circleName: null,
            savedUsd: null,
            venue: "Meteora pool",
          };
        return {
        id: `tx-${t.sig}`,
        kind: "tx" as const,
        ts: t.ts,
        sig: t.sig,
        status: t.err ? ("failed" as const) : t.confirmed ? ("success" as const) : ("pending" as const),
        reason: t.err ? describeTxError({ txErr: t.err }) : undefined,
        };
      });
    return [...swaps, ...received, ...onChain].sort((x, y) => y.ts - x.ts);
  }, [activityQuery.data, faucetHistory, chainTxs, poolSwaps, byMint]);

  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: [PORTFOLIO_QUERY_KEY.BALANCES] }),
    [queryClient],
  );

  // The chain pushes balance changes over WebSocket; the 20 s poll covers a dropped socket.
  useWalletStream(address, refresh);

  const value = useMemo<PortfolioApi>(() => {
    const totalUsd = Object.entries(balances).reduce((s, [sym, amt]) => s + amt * priceOf(sym), 0);
    return {
      balances,
      activities,
      target,
      setTarget,
      balanceOf: (s) => balances[s] ?? 0,
      priceOf,
      refresh,
      balanceError: balancesQuery.isError,
      refreshing: balancesQuery.isFetching,
      isLoading: !!address && balancesQuery.isPending,
      totalUsd,
    };
  }, [
    balances,
    activities,
    target,
    setTarget,
    priceOf,
    refresh,
    address,
    balancesQuery.isPending,
    balancesQuery.isError,
    balancesQuery.isFetching,
  ]);

  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}

export function usePortfolio(): PortfolioApi {
  const ctx = useContext(PortfolioContext);
  if (!ctx) throw new Error("usePortfolio must be used inside <PortfolioProvider>");
  return ctx;
}
