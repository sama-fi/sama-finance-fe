"use client";

import { recordFullRebalance } from "@/modules/rebalance/hooks/useRebalanceReview";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import { MatchStore, type MatchSnapshot } from "@/modules/match/utils/store";
import type { MatchSpec } from "@/modules/match/types/match";
import type { PlacedOrder } from "@/modules/order/utils/place";
import { getSettings } from "@/modules/settings/utils/settings";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";

type MatchApi = MatchSnapshot & {
  start: (spec: MatchSpec, opts: { placed: PlacedOrder[] }) => void;
  clear: () => void;
  markSeen: () => void;
};

const MatchContext = createContext<MatchStore | null>(null);

/** Holds the one order that is matching, so it keeps running while the person browses other screens. */
export function MatchProvider({ children }: { children: ReactNode }) {
  const { refresh } = usePortfolio();
  const [store] = useState(() => new MatchStore((result, { spec }) => {
    if (spec.kind === "rebalance" && spec.fullPlanOwner && result.outcome === "full") {
      recordFullRebalance(spec.fullPlanOwner);
    }
    refresh();
  }));
  return <MatchContext.Provider value={store}>{children}</MatchContext.Provider>;
}

export function useMatch(): MatchApi {
  const router = useRouter();
  const store = useContext(MatchContext);
  if (!store) throw new Error("useMatch must be used inside <MatchProvider>");
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return {
    ...snap,
    start: (spec, opts) => {
      store.start(spec, opts);
      if (getSettings().track === "full") router.push("/match");
    },
    clear: () => store.clear(),
    markSeen: () => store.markSeen(),
  };
}
