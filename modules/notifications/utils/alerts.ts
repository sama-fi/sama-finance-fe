"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useSession } from "@/components/wallet/session-context";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { useReceipts } from "./receipts";
import { money, pct } from "@/lib/format";
import { useCircleSearch, swapLink } from "@/modules/circles/components/search-provider";
import { useRebalanceReview } from "@/modules/rebalance/hooks/useRebalanceReview";
import { useSettings } from "@/modules/settings/utils/settings";
import type { Alert } from "../types/alert";

/** Ids the person cleared this visit. A reminder whose reason changes gets a new id, so it comes back. */
let dismissed: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

/** Clear only the alerts visible in the caller's list. */
export function clearAlerts(alerts: Alert[]): void {
  dismissed = new Set([...dismissed, ...alerts.map((alert) => alert.id)]);
  listeners.forEach((fn) => fn());
}

const pts = (n: number) => (Math.round(n * 10) / 10).toString();

/** In-app alerts for the connected wallet and its current preferences. */
export function useAlerts(): Alert[] {
  const settings = useSettings();
  const { nAgent, nRebal, nPrice } = settings;
  const { address } = useSession();
  const { balances, balanceError, isLoading } = usePortfolio();
  const { bySymbol, error: priceError } = useAssets();
  const receipts = useReceipts();
  const { search } = useCircleSearch();
  const { due, trigger, plan } = useRebalanceReview();
  const gone = useSyncExternalStore(
    subscribe,
    () => dismissed,
    () => dismissed,
  );
  const worst = plan.band.worst;
  const key =
    !due || !nRebal
      ? null
      : trigger === "quarterly"
        ? "quarterly"
        : `drift:${worst?.symbol}:${Math.round((worst?.driftPts ?? 0) * 10)}`;
  const reminder = useMemo<Alert[]>(() => {
    if (!key) return [];
    const n = plan.orders.length;
    const detail =
      trigger === "quarterly"
        ? `Your quarterly review is due. ${n} order${n === 1 ? "" : "s"} would bring you back to target.`
        : worst
          ? `${worst.symbol} is ${pts(worst.driftPts)} points from target (limit ${pts(worst.limitPts)}). Review ${n} order${n === 1 ? "" : "s"}.`
          : "Your portfolio is outside its range.";
    return [
      {
        id: `rebalance:${key}`,
        icon: "rebalance" as const,
        title: "Rebalance ready for review",
        detail,
        href: "/rebalance",
        minutesAgo: 0,
      },
    ];
  }, [key, trigger, worst, plan.orders.length]);
  const match = nAgent && search?.match ? search.match : null;
  const partner: Alert[] =
    match && search
      ? [
          {
            id: match.id,
            icon: "circles",
            title: "Potential Circle partner found",
            detail: `Review ${search.from} → ${search.to} · ${money(match.usd)}`,
            href: swapLink(search),
            minutesAgo: Math.max(0, Math.floor((Date.now() - match.since) / 60_000)),
          },
        ]
      : [];
  const now = Date.now();
  const history = receipts
    .filter((receipt) => receipt.owner === address && settings[receipt.preference])
    .map((receipt) => ({ ...receipt, minutesAgo: Math.max(0, Math.floor((now - receipt.at) / 60_000)) }));
  const moves: Alert[] = [];
  if (address && nPrice && !balanceError && !isLoading && !priceError) {
    for (const [symbol, balance] of Object.entries(balances)) {
      const asset = bySymbol[symbol];
      if (
        !asset ||
        balance <= 0 ||
        asset.kind !== "stock" ||
        asset.price <= 0 ||
        !Number.isFinite(asset.change24h) ||
        Math.abs(asset.change24h) < 5
      )
        continue;
      moves.push({
        id: `price:${address}:${symbol}:${Math.sign(asset.change24h)}:${Math.floor(now / 86_400_000)}`,
        icon: "bell",
        title: `${tokenLabel(symbol)} ${pct(asset.change24h)} in 24h`,
        detail: "Price move in your portfolio",
        href: `/markets/${symbol}`,
        minutesAgo: 0,
      });
    }
  }
  const shown = [...partner, ...reminder, ...moves, ...history].filter((a) => !gone.has(a.id));
  return shown;
}

export const alertAge = (minutes: number): string =>
  minutes === 0 ? "Now" : minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`;
