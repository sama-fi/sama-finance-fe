import { useMemo } from "react";
import type { OpeningCircle } from "@/modules/market/constants/pairs";
import { useRoundWindow } from "@/modules/order/hooks/useRoundWindow";

/** Circles the matcher will open in the coming rounds (pairs that have not settled yet), with the time until the next round. */
export function useOpeningSoon(): OpeningCircle[] & { loading?: boolean } {
  const q = useRoundWindow();
  const w = q.data;
  const list = useMemo(() => {
    if (!w?.upcoming?.length || w.paused) return [];
    const next = (w.phase === "open" ? w.closes_in_s : 0) + 25;
    return w.upcoming.map((p, i) => ({
      id: [p.a, p.b].sort().join("-").toLowerCase(),
      symbols: [p.a, p.b],
      ring: false,
      waiting: 0,
      secondsLeft: next + i * 65,
    }));
  }, [w]);
  return Object.assign([...list], { loading: q.isPending });
}
