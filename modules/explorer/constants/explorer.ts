import type { IconName } from "@/components/icons/icon";
import type { TxFilter, TxKind } from "../types/explorer";

export const KIND_LABEL: Record<TxKind, string> = {
  circle: "Circle match",
  ring: "Ring match",
  jupiter: "Jupiter fill",
};
export const KIND_ICON: Record<TxKind, IconName> = { circle: "merge", ring: "refresh", jupiter: "route" };

export const TX_FILTERS: Array<{ value: TxFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "circle", label: "Circle matches" },
  { value: "ring", label: "Rings" },
];

/** Rows shown in a long list. */
export const PAGE_SIZE = 50;
