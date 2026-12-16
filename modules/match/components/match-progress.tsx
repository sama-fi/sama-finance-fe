"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { Icon } from "@/components/icons/icon";
import { MatchBar } from "@/components/ui/match-bar";
import { statusText } from "@/modules/match/utils/copy";
import type { MatchRun, RunState } from "@/modules/match/types/match";
import { money, tokenAmount } from "@/lib/format";
import { mmss } from "@/lib/hooks/use-countdown";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { cx } from "@/utils/cx";

/** "12.40 of 18.00 NVDAx" style counter, in tokens for a swap and in dollars for a rebalance. */
function amountText(run: MatchRun, value: number): string {
  return run.spec.kind === "swap" ? tokenAmount(value) : money(value);
}

/** Counter, countdown, matched bar and the one-line status of a running round. */
export function MatchProgress({ run, state }: { run: MatchRun; state: RunState }) {
  const swap = run.spec.kind === "swap";
  const pm = state.total ? Math.round((state.matched / state.total) * 100) : 0;
  const ended = state.phase === "settle" || state.phase === "done" || state.phase === "failed";
  const left = mmss(Math.floor(state.secondsLeft));

  if (state.delayed)
    return (
      <p role="status" className="mt-5 text-sm text-t2">
        Waiting for verified order totals. Keep this order open and check{" "}
        <Link className="text-act underline" href="/activity">
          Activity
        </Link>{" "}
        before trading again.
      </p>
    );

  // While people are landing, the status line names the one who is landing now.
  let status = statusText(run, state.phase);
  if (swap && state.phase === "match") {
    const landing = run.legs[0]!.landings.find((l) => state.t >= l.at - 1.15 && state.t < l.at + 0.5);
    if (landing && !landing.pending && run.spec.kind === "swap")
      status = `${state.t < landing.at ? "Matching" : "Matched"} ${tokenAmount(landing.units)} ${tokenLabel(run.spec.from)} with ${landing.wallet}`;
  }
  const tone = state.phase === "failed" ? "x" : state.phase === "done" ? "ok" : "run";

  return (
    <>
      <div className="mt-6 phone:mt-4">
        <div className="text-sm text-t2">Matched in SAMA</div>
        <div className="flex items-end justify-between gap-4">
          <div className="overflow-hidden text-[clamp(22px,3vw,32px)] leading-[1.1] font-semibold tracking-tight text-ellipsis whitespace-nowrap tabular-nums">
            {amountText(run, state.matched)}{" "}
            <span className="text-[.62em] font-medium text-t2">
              of {amountText(run, state.total)}
              {swap && run.spec.kind === "swap" ? ` ${tokenLabel(run.spec.from)}` : ""}
            </span>
          </div>
          <div
            className="flex items-center gap-1.5 text-[15px] text-t2 tabular-nums"
            title={ended ? "Window closed" : "Time left in this round"}
          >
            <Icon name="clock" size={16} />
            <span>{state.phase === "done" ? "Done" : ended ? "Verifying" : left}</span>
          </div>
        </div>
        <MatchBar className="mt-3.5 h-2" matched={pm} />
        <div className="mt-2.5 flex flex-wrap gap-4 text-sm text-t2">
          <span className="flex items-center gap-2">
            <i className="size-2 rounded-full bg-match" />
            {pm}% matched in SAMA
          </span>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-3 rounded-2xl bg-s1 px-4.5 py-3.5 text-[15px] phone:mt-4 phone:text-sm">
        <span className={cx("flex", tone === "x" ? "text-neg" : tone === "ok" ? "text-pos" : "text-match")}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={tone}
              className="flex"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <Icon
                name={tone === "x" ? "alert" : tone === "ok" ? "check" : "loading"}
                size={18}
                spin={tone === "run"}
              />
            </motion.span>
          </AnimatePresence>
        </span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={status}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            {status}
          </motion.span>
        </AnimatePresence>
      </div>
    </>
  );
}
