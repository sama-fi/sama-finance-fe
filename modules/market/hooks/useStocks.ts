import { useMemo } from "react";
import { useAssets } from "@/modules/assets/components/assets-provider";
import type { Stock } from "../types/market";

/** Every stock the API lists. There is no price history yet, so `spark` is empty and the line is simply absent. */
export function useStocks() {
  const { assets, isLoading, error } = useAssets();
  const stocks = useMemo<Stock[]>(() => assets.filter((a) => a.kind === "stock").map((a) => ({ ...a, spark: [] })), [assets]);
  return { stocks, isLoading, error };
}
