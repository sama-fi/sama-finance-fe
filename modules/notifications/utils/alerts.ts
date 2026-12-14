"use client";

import { useMemo, useSyncExternalStore } from "react";
import { money } from "@/lib/format";
import { useCircleSearch, swapLink } from "@/modules/circles/components/search-provider";
import { useRebalanceReview } from "@/modules/rebalance/hooks/useRebalanceReview";
import { useSettings } from "@/modules/settings/utils/settings";
import type { Alert } from "../types/alert";

/** Ids the person cleared this visit. A reminder whose reason changes gets a new id, so it comes back. */
let dismissed: ReadonlySet<string> = new Set();
let visible: Alert[] = [];
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

/** Hides `id` and every other alert showing right now ("Clear all"). */
export function clearAlerts(id?: string): void {
  dismissed = new Set([...dismissed, ...visible.map((a) => a.id), ...(id ? [id] : [])]);
  listeners.forEach((fn) => fn());
}

const pts = (n: number) => (Math.round(n * 10) / 10).toString();

/**
 * Alerts to show: a Circle partner found by the search (when "Ring matches" is on) and the rebalance reminder
 * (when "Rebalance reminders" is on). The reminder is worked out here from the wallet's own balances and
 * target, and it updates as the chain pushes changes (see `useWalletStream`). `GET /v1/notifications` is not
 * served yet, so nothing else is listed (never invented ones).
 */
export function useAlerts(): Alert[] {
  const { nAgent, nRebal } = useSettings();
  const { search } = useCircleSearch();
  const { due, trigger, plan } = useRebalanceReview();
  const gone = useSyncExternalStore(subscribe, () => dismissed, () => dismissed);
  const worst = plan.band.worst;
  const key = !due || !nRebal ? null : trigger === "quarterly" ? "quarterly" : `drift:${worst?.symbol}:${Math.round((worst?.driftPts ?? 0) * 10)}`;
  const reminder = useMemo<Alert[]>(() => {
    if (!key) return [];
    const n = plan.orders.length;
    const detail = trigger === "quarterly"
      ? `Your quarterly review is due. ${n} order${n === 1 ? "" : "s"} would bring you back to target.`
      : worst
        ? `${worst.symbol} is ${pts(worst.driftPts)} points from target (limit ${pts(worst.limitPts)}). Review ${n} order${n === 1 ? "" : "s"}.`
        : "Your portfolio is outside its range.";
    return [{ id: `rebalance:${key}`, icon: "rebalance" as const, title: "Rebalance ready for review", detail, href: "/rebalance", minutesAgo: 0 }];
  }, [key, trigger, worst, plan.orders.length]);
  const match = nAgent && search?.match ? search.match : null;
  const partner: Alert[] = match && search
    ? [{
        id: match.id,
        icon: "circles",
        title: "Potential Circle partner found",
        detail: `Review ${search.from} → ${search.to} · ${money(match.usd)}`,
        href: swapLink(search),
        minutesAgo: Math.max(0, Math.floor((Date.now() - match.since) / 60_000)),
      }]
    : [];
  const shown = [...reminder, ...partner].filter((a) => !gone.has(a.id));
  visible = shown;
  return shown;
}

export const alertAge = (minutes: number): string => (minutes === 0 ? "Now" : minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`);
