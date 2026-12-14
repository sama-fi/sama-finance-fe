import { tokenLabel } from "@/modules/swap/utils/quote";
import type { MatchRun, Phase, RunState } from "@/modules/match/types/match";

/** Text for the status row and the progress button, shared so every place says the same thing. */
export function statusText(run: MatchRun, phase: Phase): string {
  if ((phase === "find" || phase === "match") && run.spec.submissionNotice) return run.spec.submissionNotice;
  const swap = run.spec.kind === "swap";
  const leg = run.legs[0]!;
  if (phase === "find") return `Finding a Circle for ${swap && run.spec.kind === "swap" ? `${tokenLabel(run.spec.from)} → ${tokenLabel(run.spec.to)}` : `${run.legs.length} trades`}`;
  if (phase === "match") {
    if (run.outcome === "none") return `No one going the other way yet in Circle ${leg.circleName}`;
    return swap ? `Matching in Circle ${leg.circleName} at the reference price` : "Matching your trades at the reference price";
  }
  if (phase === "settle") {
    if (run.outcome === "full") return "Fully matched. Settling on Solana";
    if (run.outcome === "none") return `No one matched in ${run.waitMinutes} minutes. Nothing was traded, and your funds stay in your wallet`;
    return "Nothing was traded for the unmatched part";
  }
  if (phase === "failed") return "No fill confirmed for this order";
  return "Done";
}

/** Label inside the call-to-action button while a round runs, and after it. */
export function jobLabel(run: MatchRun, state: RunState, done: { matchedPct: number; failed: boolean } | null): string {
  const swap = run.spec.kind === "swap";
  const noun = swap ? "Swap" : "Rebalance";
  if (done) return done.failed ? `${noun} ended without a fill` : `${noun} done · ${Math.round(done.matchedPct)}% matched`;
  if (state.phase === "find") return "Sealed until the round closes…";
  if (state.phase === "failed") return "No fill confirmed";
  if (state.phase === "settle") return run.outcome === "full" ? "Settling on Solana…" : "Leaving the unmatched part in your wallet…";
  const pct = state.total ? Math.round((state.matched / state.total) * 100) : 0;
  return pct === 0 ? (run.outcome === "none" ? "Waiting for orders…" : "Matching…") : `Matching · ${pct}% matched`;
}
