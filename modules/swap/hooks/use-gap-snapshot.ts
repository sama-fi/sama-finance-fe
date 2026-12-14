"use client";

import { useQuery } from "@tanstack/react-query";
import type { GapSnapshot } from "@/modules/swap/utils/gapmon";

/** Latest Gap Monitor snapshot (`public/data/gapmon.json`, refreshed by `scripts/gapmon.mjs`). A missing file means "not measured". */
export function useGapSnapshot(): GapSnapshot | undefined {
  return useQuery({
    queryKey: ["gapmon"],
    queryFn: async (): Promise<GapSnapshot> => {
      const res = await fetch("/data/gapmon.json", { cache: "no-cache" });
      if (!res.ok) throw new Error("gapmon unavailable");
      return res.json();
    },
    staleTime: 10 * 60_000,
    retry: false,
  }).data;
}
