import { useMemo } from "react";
import { useAssets } from "@/modules/assets/components/assets-provider";
import type { Stock } from "../types/market";

/** Visible groups fetch their seven-day price history separately. */
export function useStocks() {
  const { assets, isLoading, error } = useAssets();
  const stocks = useMemo<Stock[]>(() => assets.filter((a) => a.kind === "stock"), [assets]);
  return { stocks, isLoading, error };
}
