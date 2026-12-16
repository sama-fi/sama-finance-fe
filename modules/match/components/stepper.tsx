"use client";

import { motion } from "motion/react";
import { Fragment } from "react";
import { Icon } from "@/components/icons/icon";
import type { Phase } from "@/modules/match/types/match";
import { cx } from "@/utils/cx";

const STEPS = ["Signed", "Finding a Circle", "Matching", "Settling"];

/** Index of the step that is running for a phase. Signing is always already done. */
const activeStep = (phase: Phase): number =>
  phase === "find" ? 1 : phase === "match" ? 2 : phase === "settle" || phase === "done" ? 3 : 2;

/** The four stages of a round. Finished steps tick, the running one pulses, and the lines between fill in green. */
export function Stepper({ phase }: { phase: Phase }) {
  const current = activeStep(phase);
  const failed = phase === "failed";
  return (
    <div className="mt-1 mb-4.5 flex flex-wrap items-center gap-2 phone:flex-nowrap">
      {STEPS.map((label, i) => {
        const done = i < current;
        const running = i === current && !failed;
        const stopped = i === current && failed;
        return (
          <Fragment key={label}>
            {i > 0 && (
              <span className="relative h-0.5 shrink basis-12 phone:basis-4 phone:grow overflow-hidden rounded-[1px] bg-s2">
                <motion.i
                  className="absolute inset-0 origin-left bg-pos"
                  initial={false}
                  animate={{ scaleX: i <= current ? 1 : 0 }}
                  transition={{ duration: 0.4 }}
                />
              </span>
            )}
            <span
              className={cx(
                "flex items-center gap-2 text-sm font-semibold transition-colors",
                done || running ? "text-t1" : stopped ? "text-neg" : "text-t3",
              )}
            >
              <motion.span
                className={cx(
                  "flex size-6.5 items-center justify-center rounded-full text-xs",
                  done && "bg-[color-mix(in_srgb,var(--pos)_16%,transparent)] text-pos",
                  running && "bg-matchsoft text-match",
                  stopped && "border border-neg text-neg",
                  !done && !running && !stopped && "bg-s2",
                )}
                animate={running ? { scale: [1, 1.12, 1] } : { scale: 1 }}
                transition={running ? { duration: 1.4, repeat: Infinity } : undefined}
              >
                {done ? (
                  <Icon name="tick" size={14} />
                ) : stopped ? (
                  "!"
                ) : (
                  <i className={cx("size-1.75 rounded-full", running ? "bg-match" : "bg-t3")} />
                )}
              </motion.span>
              <span className={cx(!running && !stopped && "phone:hidden")}>{label}</span>
            </span>
          </Fragment>
        );
      })}
    </div>
  );
}
