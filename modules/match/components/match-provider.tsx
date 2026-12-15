"use client";

import { signature as solanaSignature } from "@solana/kit";
import { txUrl } from "@/lib/solana";
import { rpc } from "@/modules/order/utils/build";
import { routeReceived, type OrderExecution } from "../utils/execution";
import { recordFullRebalance } from "@/modules/rebalance/hooks/useRebalanceReview";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { MatchStore, type MatchSnapshot } from "@/modules/match/utils/store";
import type { MatchSpec } from "@/modules/match/types/match";
import type { PlacedOrder } from "@/modules/order/utils/place";
import { recordReceipt } from "@/modules/notifications/utils/receipts";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { getSettings } from "@/modules/settings/utils/settings";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";

type MatchApi = MatchSnapshot & {
  routing: boolean;
  updateRoute: MatchStore["updateRoute"];
  start: (spec: MatchSpec, opts: { placed: PlacedOrder[] }) => void;
  clear: () => void;
  markSeen: () => void;
};

const MatchContext = createContext<MatchStore | null>(null);

/** Holds the one order that is matching, so it keeps running while the person browses other screens. */
export function MatchProvider({ children }: { children: ReactNode }) {
  const { refresh } = usePortfolio();
  const [store] = useState(
    () =>
      new MatchStore((result, { spec, id }) => {
        if (spec.kind === "rebalance" && spec.fullPlanOwner && result.outcome === "full") {
          recordFullRebalance(spec.fullPlanOwner);
        }
        const owner = result.executions[0]?.placed.owner;
        const partial =
          result.outcome === "partial" &&
          result.executions.some(
            ({ execution }) => execution.fills.length > 0 && execution.remaining_atoms !== "0",
          );
        if (owner && (partial || (result.kind === "swap" && result.outcome === "full"))) {
          recordReceipt({
            id: "settlement:" + id,
            owner,
            preference: partial ? "nPartial" : "nSwap",
            icon: "swap",
            title: partial ? "Partial match confirmed" : "Swap complete",
            detail:
              result.kind === "swap"
                ? `${tokenLabel(result.from)} → ${tokenLabel(result.to)} · ${Math.round(result.matchedPct)}% matched`
                : result.headline,
            href: "/activity",
          });
        }
        refresh();
      }),
  );
  return (
    <MatchContext.Provider value={store}>
      <PendingRoutes />
      {children}
    </MatchContext.Provider>
  );
}

export function useMatch(): MatchApi {
  const router = useRouter();
  const store = useContext(MatchContext);
  if (!store) throw new Error("useMatch must be used inside <MatchProvider>");
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return {
    ...snap,
    routing: !!snap.result?.executions.some((x) => x.route?.status === "pending"),
    updateRoute: store.updateRoute,
    start: (spec, opts) => {
      store.start(spec, opts);
      if (getSettings().track === "full") router.push("/match");
    },
    clear: () => store.clear(),
    markSeen: () => store.markSeen(),
  };
}

// Keep checking signed transactions when the user leaves the match screen.
function PendingRoutes() {
  const { result, updateRoute } = useMatch();
  return (
    result?.executions.map(
      (entry) =>
        entry.route?.status === "pending" && (
          <CheckRoute key={entry.placed.order} entry={entry} updateRoute={updateRoute} />
        ),
    ) ?? null
  );
}

function CheckRoute({
  entry,
  updateRoute,
}: {
  entry: OrderExecution;
  updateRoute: MatchStore["updateRoute"];
}) {
  const { placed, route, execution } = entry;
  const sig = route?.signature;
  const atoms = execution.remaining_atoms;
  const { refresh } = usePortfolio();
  // A signature alone is not evidence of a swap. Verify both token deltas for the signing wallet.
  useEffect(() => {
    if (!sig || route?.status !== "pending") return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function verify() {
      try {
        const tx = await rpc
          .getTransaction(solanaSignature(sig!), {
            commitment: "confirmed",
            encoding: "json",
            maxSupportedTransactionVersion: 0,
          })
          .send();
        if (stopped) return;
        if (tx?.meta?.err) {
          updateRoute(placed.order, { status: "failed", signature: sig! });
          return;
        }
        if (tx?.meta?.preTokenBalances && tx.meta.postTokenBalances) {
          const received = routeReceived(placed, atoms, tx.meta.preTokenBalances, tx.meta.postTokenBalances);
          if (received) {
            updateRoute(placed.order, { status: "confirmed", signature: sig!, received });
            recordReceipt({
              id: "route:" + sig,
              owner: placed.owner,
              preference: "nSwap",
              icon: "swap",
              title: "External swap confirmed",
              detail: `${tokenLabel(placed.from)} → ${tokenLabel(placed.to)}`,
              href: txUrl(sig!),
            });
            refresh();
            return;
          }
        }
      } catch {
        /* Keep the signature pending while RPC is unavailable. */
      }
      if (!stopped) timer = setTimeout(verify, 4000);
    }
    void verify();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [sig, route?.status, placed, atoms, updateRoute, refresh]);

  return null;
}
