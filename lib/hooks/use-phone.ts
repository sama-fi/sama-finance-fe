"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 760px)";
const subscribe = (fn: () => void) => {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", fn);
  return () => mq.removeEventListener("change", fn);
};

/** True on phone-width screens (same breakpoint as the `phone` Tailwind variant). */
export const usePhone = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
