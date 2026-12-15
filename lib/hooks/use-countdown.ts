"use client";

import { useState, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(fn: () => void) {
  listeners.add(fn);
  timer ??= setInterval(() => listeners.forEach((l) => l()), 1000);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

const wholeSeconds = () => Math.floor(Date.now() / 1000);

/** The current second, shared by everything that counts down so a screen runs one timer, not one per row. */
export const useSecond = (): number => useSyncExternalStore(subscribe, wholeSeconds, wholeSeconds);

/** Seconds left from `seconds`, counting down once a second until zero. */
export function useCountdown(seconds: number): number {
  const now = useSecond();
  const [start] = useState(wholeSeconds);
  return Math.max(0, seconds - (now - start));
}

export const mmss = (s: number): string =>
  `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, "0")}`;
