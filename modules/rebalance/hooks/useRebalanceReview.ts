"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useSession } from "@/components/wallet/session-context";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { buildPlan, driftRows } from "@/modules/portfolio/utils/plan";
import { nextQuarter, reviewTrigger, validMix } from "@/modules/portfolio/utils/rebalance-engine";

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener("sama-review", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("sama-review", update);
  };
}

function save(key: string, timestamp: number) {
  try {
    localStorage.setItem(key, String(timestamp));
    window.dispatchEvent(new Event("sama-review"));
    return true;
  } catch {
    return false;
  }
}

export function recordFullRebalance(address: string) {
  save("sama-full:" + address, Date.now());
}

function useTimestamp(key: string) {
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        const value = Number(localStorage.getItem(key));
        return Number.isSafeInteger(value) && value > 0 ? value : 0;
      } catch {
        return 0;
      }
    },
    () => 0,
  );
}

export function useRebalanceReview() {
  const { address } = useSession();
  const { balances, target, priceOf, isLoading, balanceError } = usePortfolio();
  const { bySymbol, error, isLoading: loadingPrices } = useAssets();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const key = "sama-quarter:" + address;
  const since = useTimestamp(key);
  const last = useTimestamp("sama-full:" + address);
  const rows = useMemo(() => driftRows(balances, target, priceOf), [balances, target, priceOf]);
  const plan = useMemo(() => buildPlan(rows, priceOf), [rows, priceOf]);
  const invalid = rows.find(
    ({ symbol, target }) =>
      (target || balances[symbol]) &&
      (!bySymbol[symbol]?.tradable || !Number.isFinite(priceOf(symbol)) || priceOf(symbol) <= 0),
  );
  const blocked =
    isLoading || loadingPrices
      ? "Loading balances and prices…"
      : balanceError || error
        ? "Unable to refresh balances or prices."
        : invalid
          ? "Check price and trading availability for " + invalid.symbol
          : !validMix(rows)
            ? "Set valid weights totaling 100%."
            : plan.portfolioUsd <= 0
              ? "No balance in the tracked assets."
              : null;
  const trigger = reviewTrigger(plan.band.breached, since, last, now);
  const due =
    !!address &&
    !blocked &&
    trigger !== "hold" &&
    plan.orders.length > 0 &&
    rows.reduce((sum, r) => sum + r.target, 0) === 100;
  return {
    rows,
    plan,
    now,
    last,
    blocked,
    due,
    trigger,
    quarterly: since > 0,
    next: nextQuarter(Math.max(since, last)),
    toggleQuarterly: () => save(key, since ? 0 : Date.now()),
  } as const;
}
