import type { IconName } from "@/components/icons/icon";

export type AlertCategory = "swap" | "partial" | "circle" | "rebalance" | "price";

/** A wallet or portfolio notification shown inside SAMA. */
export type Alert = {
  id: string;
  category: AlertCategory;
  icon: IconName;
  title: string;
  detail: string;
  href: string;
  at: number | null;
};
