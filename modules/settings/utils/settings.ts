"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_SETTINGS, SETTINGS_KEY } from "../constants/settings";
import type { Settings } from "../types/settings";

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  const sync = (event: StorageEvent) => {
    if (event.key === SETTINGS_KEY || event.key === null) {
      cache = null;
      fn();
    }
  };
  window.addEventListener("storage", sync);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", sync);
  };
};

let cache: Settings | null = null;

function read(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  if (cache) return cache;
  try {
    cache = { ...DEFAULT_SETTINGS, ...JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "{}") };
  } catch {
    cache = DEFAULT_SETTINGS;
  }
  return cache!;
}

/** Settings read outside React (the matching engine and the swap submit use this). */
export const getSettings = read;

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
  cache = { ...read(), [key]: value };
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(cache));
  } catch {
    /* Apply settings for this session. */
  }
  listeners.forEach((fn) => fn());
}

export const useSettings = (): Settings => useSyncExternalStore(subscribe, read, () => DEFAULT_SETTINGS);

/** Slippage in percent. "Auto" uses 0.5%. */
export const slippagePct = (s: Settings = read()): number => (s.slip === "auto" ? 0.5 : Number(s.slip));

/** Masks a figure when the person chose to hide balances. */
export const useMasked = (): ((text: string) => string) => {
  const { hide } = useSettings();
  return (text) => (hide ? "••••" : text);
};
