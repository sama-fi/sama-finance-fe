import { useFeeSavings } from "./useFeeSavings";
import { useMemo } from "react";
import { useFetchCircles } from "@/modules/indexer/hooks/useIndexer";
import type { IdxCircle } from "@/modules/indexer/types/indexer";
import type { Circle, CircleStatus } from "../types/circles";

const status = (fills24h: number): CircleStatus =>
  fills24h >= 6 ? "busy" : fills24h >= 2 ? "steady" : "quiet";

// The detail endpoint returns the id but not the two symbols, so they come from the id ("aaplx-nvdax") when absent.
export function toCircle(c: IdxCircle, now: number, estimate: ReturnType<typeof useFeeSavings>): Circle {
  const a = c.a ?? c.id.split("-")[0]!.toUpperCase();
  const b = c.b ?? c.id.split("-")[1]!.toUpperCase();
  return {
    id: c.id,
    a,
    b,
    status: status(c.fills_24h),
    people: c.people,
    agents: 0,
    matchedUsd: c.volume_24h_usd,
    swaps: c.fills_24h,
    savedUsd: c.compared_fills_24h && Number.isFinite(c.saved_24h_usd) ? c.saved_24h_usd! : null,
    compared: c.compared_fills_24h ?? 0,
    estimatedFees: estimate(a, b, c.volume_24h_usd),
    lastMinutes: Math.max(0, Math.round((now - c.last_at) / 60000)),
    waiting: 0,
    mine: false,
    creator: c.creator?.address ?? null,
    open: false,
  };
}

export function useCircles() {
  const q = useFetchCircles();
  const estimate = useFeeSavings();
  const circles = useMemo(() => {
    const now = Date.now();
    return (q.data?.items ?? []).map((c) => toCircle(c, now, estimate));
  }, [q.data, estimate]);
  return {
    circles,
    total: q.data?.total ?? 0,
    isPending: q.isPending,
    volumeUsd: (q.data?.items ?? []).reduce((s, c) => s + c.volume_usd, 0),
  };
}
