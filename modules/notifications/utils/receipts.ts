"use client";

import { useSyncExternalStore } from "react";
import type { Alert } from "../types/alert";
import { getSettings } from "@/modules/settings/utils/settings";

type Receipt = Omit<Alert, "category" | "at"> & {
  owner: string;
  at: number;
  preference: "nSwap" | "nPartial";
};

const key = "sama.notification-receipts";
const empty: Receipt[] = [];
let cache: Receipt[] | undefined;
const listeners = new Set<() => void>();

function read() {
  if (cache) return cache;
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
    cache = Array.isArray(saved) ? saved : [];
  } catch {
    cache = [];
  }
  return cache!;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const sync = (event: StorageEvent) => {
    if (event.key === key || event.key === null) {
      cache = undefined;
      listener();
    }
  };
  window.addEventListener("storage", sync);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", sync);
  };
};

export function recordReceipt(receipt: Omit<Receipt, "at">) {
  if (
    !getSettings()[receipt.preference] ||
    read().some((item) => item.id === receipt.id && item.owner === receipt.owner)
  )
    return;
  cache = [{ ...receipt, at: Date.now() }, ...read()].slice(0, 100);
  try {
    localStorage.setItem(key, JSON.stringify(cache));
  } catch {
    /* Keep the current session usable. */
  }
  listeners.forEach((listener) => listener());
}

export function useReceipts() {
  return useSyncExternalStore(subscribe, read, () => empty);
}
