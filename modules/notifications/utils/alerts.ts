"use client";

import { useSyncExternalStore } from "react";
import { env } from "@/lib/env";
import { useSettings } from "@/modules/settings/utils/settings";
import type { Alert } from "../types/alert";

/** Whether the person cleared the list this visit. Shared by the bell menu and the Notifications page. */
let cleared = false;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function clearAlerts(): void {
  cleared = true;
  listeners.forEach((fn) => fn());
}

/** Alerts to show. `GET /v1/notifications` is not served yet, so there are none (never invented ones). */
export function useAlerts(): Alert[] {
  useSettings();
  useSyncExternalStore(subscribe, () => cleared, () => false);
  return [];
}

export const alertAge = (minutes: number): string => (minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`);
