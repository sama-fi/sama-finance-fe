"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons/icon";
import { Cta, Note } from "@/modules/trade/components/cta";
import { Spinner } from "@/components/ui/spinner";
import { jobLabel, statusText } from "@/modules/match/utils/copy";
import type { MatchRun, Result, RunState } from "@/modules/match/types/match";
import { cx } from "@/utils/cx";
import { useMatch } from "@/modules/match/components/match-provider";

export type Job = { run: MatchRun; state: RunState; result: Result | null };

/** The order that is matching or just finished, for one kind of screen, until the person has seen the result. */
export function useJob(kind: "swap" | "rebalance"): Job | null {
  const { run, state, result, seen } = useMatch();
  if (!run || !state || run.spec.kind !== kind) return null;
  // A failed order goes back to the normal button once seen; a success stays green until the person clicks "New swap" or "Done".
  if (result && seen && result.outcome === "failed") return null;
  return { run, state, result };
}

const SPRING = { type: "spring", stiffness: 140, damping: 24 } as const;

/**
 * Replaces the call to action while an order is matching: the button itself is the progress bar, so the person
 * never loses track of the order. Tapping it opens the live view.
 */
export function JobCta({ job }: { job: Job }) {
  const router = useRouter();
  const { clear, routing } = useMatch();
  const { run, state, result } = job;
  const done = !!result && !routing;
  const routed = result?.executions.some((x) => x.route?.status === "confirmed");
  const left = result?.executions.some(
    (x) => x.execution.remaining_atoms !== "0" && x.route?.status !== "confirmed",
  );
  const failed = result?.outcome === "failed";
  const pm = done ? (failed ? 0 : 100) : state.total ? (state.matched / state.total) * 100 : 0;
  const swap = run.spec.kind === "swap";
  const label = routing
    ? "Checking external swap…"
    : left
      ? "Review unmatched amount"
      : routed
        ? "Submitted orders filled"
        : jobLabel(run, state, result ? { matchedPct: result.matchedPct, failed } : null);
  const note = routing
    ? "Waiting for confirmation on Solana"
    : routed
      ? "External swap confirmed"
      : done
        ? result.headline
        : statusText(run, state.phase);

  return (
    <>
      <Cta
        tone="busy"
        fill={
          <>
            <motion.i
              className="absolute inset-y-0 left-0 bg-[color-mix(in_srgb,var(--ac)_30%,transparent)]"
              initial={false}
              animate={{ width: `${pm}%`, opacity: done ? 0 : 1 }}
              transition={SPRING}
            />
          </>
        }
        aria-label={`${label}. Open details`}
        onClick={() => router.push("/match")}
        className={cx(
          "cursor-pointer transition-colors duration-300",
          done &&
            !left &&
            (failed
              ? "bg-[color-mix(in_srgb,var(--neg)_15%,var(--s1))]! text-neg!"
              : "bg-[color-mix(in_srgb,var(--pos)_15%,var(--s1))]! text-pos!"),
        )}
      >
        <span className="relative flex items-center gap-2.5 tabular-nums">
          {done ? <Icon name={failed ? "alert" : left ? "clock" : "check"} size={18} /> : <Spinner />}
          <b className="font-semibold">{label}</b>
        </span>
      </Cta>
      <Note>
        {note.replace(/\.$/, "")}.{" "}
        <button type="button" onClick={() => router.push("/match")}>
          {result ? "View details" : "Watch live"}
        </button>
        {!done && !result && state.delayed && (
          <>
            {" · "}
            <button type="button" onClick={clear}>
              Dismiss
            </button>
          </>
        )}
        {done && (
          <>
            {" · "}
            <button type="button" onClick={clear}>
              {failed ? "Try again" : swap ? "New swap" : "Done"}
            </button>
          </>
        )}
      </Note>
    </>
  );
}
