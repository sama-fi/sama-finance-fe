"use client";

import { useSyncExternalStore } from "react";
import { money } from "@/lib/format";
import { useCircleSearch, swapLink } from "@/modules/circles/components/search-provider";
import { useSettings } from "@/modules/settings/utils/settings";
import type { Alert } from "../types/alert";

let dismissed = "";
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

export function clearAlerts(id: string): void {
  dismissed = id;
  listeners.forEach((fn) => fn());
}

export function useAlerts(): Alert[] {
  const { nAgent } = useSettings();
  const { search } = useCircleSearch();
  const hidden = useSyncExternalStore(subscribe, () => dismissed, () => "");
  if (!nAgent || !search?.match || search.match.id === hidden) return [];
  return [{
    id: search.match.id,
    icon: "circles",
    title: "Potential Circle partner found",
    detail: `Review ${search.from} → ${search.to} · ${money(search.match.usd)}`,
    href: swapLink(search),
    minutesAgo: Math.max(0, Math.floor((Date.now() - search.match.since) / 60_000)),
  }];
}

export const alertAge = (minutes: number): string => minutes === 0 ? "Now" : `${minutes} min`;
