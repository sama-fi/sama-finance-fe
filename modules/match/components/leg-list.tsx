import { TokenLogo } from "@/components/token/token-logo";
import { Card } from "@/components/ui/card";
import { MatchBar } from "@/components/ui/match-bar";
import { money, tokenAmount } from "@/lib/format";
import type { MatchRun, RunState } from "@/modules/match/types/match";
import { tokenLabel } from "@/modules/swap/utils/quote";

/** Per-trade progress of a rebalance: what each leg does, where it matches, and how much has been matched. */
export function LegList({ run, state }: { run: MatchRun; state: RunState }) {
  return (
    <Card className="px-5 py-1.5">
      {run.legs.map((leg, i) => {
        const s = state.legs[i]!;
        const note =
          state.t < leg.foundAt
            ? "Searching…"
            : state.phase === "find"
              ? `Circle ${leg.circleName} · ${leg.orders} orders waiting`
              : state.phase === "failed"
                ? "Stopped. Nothing traded"
                : state.phase === "match"
                  ? run.outcome === "none"
                    ? `Waiting in ${leg.circleName} · no orders yet`
                    : `Matching in ${leg.circleName}`
                  : s.matched >= leg.units
                    ? "Matched"
                    : s.matched > 0
                      ? "Partially matched"
                      : "Checking settlement…";
        return (
          <div
            key={leg.symbol + i}
            className="grid grid-cols-[minmax(220px,1.1fr)_minmax(0,1fr)_140px] items-center gap-5 border-t border-bd py-4 first:border-0 max-[700px]:grid-cols-[minmax(0,1fr)_auto] max-[700px]:gap-y-2.5"
          >
            <span className="flex items-center gap-3">
              <TokenLogo symbol={leg.symbol} size={32} />
              <span className="min-w-0">
                <b className="block truncate font-semibold">
                  {leg.side === "sell" ? "Sell" : "Buy"} {tokenAmount(leg.units)} {tokenLabel(leg.symbol)}
                </b>
                <small className="block truncate text-[13px] text-t3">{note}</small>
              </span>
            </span>
            <MatchBar
              className="h-2 max-[700px]:order-3 max-[700px]:col-span-full"
              matched={(s.matched / leg.units) * 100}
            />
            <span className="text-right text-[13px] tabular-nums">
              <b>{tokenAmount(s.matched)}</b> <span className="text-t3">of {tokenAmount(leg.units)}</span>
              <small className="block text-t3">{money(leg.usd)}</small>
            </span>
          </div>
        );
      })}
    </Card>
  );
}
