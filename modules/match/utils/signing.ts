"use client";

import { useSyncExternalStore } from "react";

/**
 * The order that is being signed and sent right now, kept outside any screen. Sending takes a while (a wallet prompt,
 * then each order), and the person may open another page meanwhile; the button on the screen they come back to must
 * still show where it is, and a second order must not be started on top of the first.
 */
export type Signing = { kind: "swap" | "rebalance"; status: string } | null;

let state: Signing = null;
const listeners = new Set<() => void>();

export const signingStore = {
  get: (): Signing => state,
  set(next: Signing) {
    state = next;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

/** `mine`: this screen's order is being sent. `other`: the other screen's is, so this one must wait. */
export function useSigning(kind: "swap" | "rebalance"): { mine: boolean; other: boolean; status: string } {
  const s = useSyncExternalStore(signingStore.subscribe, signingStore.get, () => null);
  return { mine: s?.kind === kind, other: !!s && s.kind !== kind, status: s?.kind === kind ? s.status : "" };
}
