import { money, tokenAmountPrecise } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import type { Tx } from "../types/explorer";

/** Whole dollars for big figures, cents under ten. */
export const usdc = (n: number): string => money(n, n < 10 ? 2 : 0);

/** "NVDAx → TSLAx → NFLXx" for a ring, "NVDAx → NFLXx" otherwise. */
export const route = (t: Pick<Tx, "a" | "b" | "third">): string =>
  [t.a, t.third, t.b]
    .filter(Boolean)
    .map((s) => tokenLabel(s!))
    .join(" → ");

/** "0.80 NVDAx → NFLXx" */
export const pairText = (t: Tx): string => `${tokenAmountPrecise(t.qty, t.a)} ${route(t)}`;

export function ago(ts: number, now: number): string {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`;
}
