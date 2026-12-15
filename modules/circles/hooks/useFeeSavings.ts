import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { env } from "@/lib/env";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { feeSavings, type PoolManifest } from "../utils/fee-savings";

export function useFeeSavings() {
  const { bySymbol } = useAssets();
  const pools = useQuery({
    queryKey: ["devnet-pool-fees"],
    enabled: env.cluster === "devnet",
    staleTime: 300_000,
    retry: 1,
    queryFn: async ({ signal }): Promise<PoolManifest> => {
      const res = await fetch("/data/pools.json", { signal, cache: "no-cache" });
      if (!res.ok) throw new Error("Pool fees unavailable");
      return res.json();
    },
  });
  const manifest = env.cluster === "devnet" && !pools.isError ? pools.data : undefined;
  return useCallback(
    (a: string, b: string, matched: number) => feeSavings(manifest, bySymbol, a, b, matched),
    [manifest, bySymbol],
  );
}
