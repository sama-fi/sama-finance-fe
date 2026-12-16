import type { Asset } from "@/modules/swap/types/swap";

export type Stock = Asset;

export type MarketTab = "traded" | "gain" | "lose" | "matched" | "yours";
export type MarketView = "list" | "cards";
export type StockRange = "1D" | "1W" | "1M" | "1Y";
