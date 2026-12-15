"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState } from "react";
import { Icon } from "@/components/icons/icon";
import { cx } from "@/utils/cx";
import { useMatch } from "@/modules/match/components/match-provider";

/**
 * Small progress pill in the top bar for an order that is matching while the person is on another screen. It hides
 * where the order already shows itself: on its own Swap/Rebalance button and on the live view.
 */
export function JobPill() {
  const { run, state, result, seen } = useMatch();
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState<unknown>(null);
  const hostPath = run?.spec.kind === "swap" ? "/swap" : "/rebalance";
  const visible =
    dismissed !== run &&
    !!run &&
    !!state &&
    !(result && seen) &&
    pathname !== hostPath &&
    pathname !== "/match";

  const done = !!result;
  // A finished order shows its pill for a few seconds, then it slides away (the timer starts when the pill is on screen and done).
  const autoHide = useCallback(
    (el: HTMLElement | null) => {
      if (!el || !done) return;
      const id = setTimeout(() => setDismissed(run), 4000);
      return () => clearTimeout(id);
    },
    [done, run],
  );
  const failed = result?.outcome === "failed";
  const pct = done ? (failed ? 0 : 100) : state && state.total ? (state.matched / state.total) * 100 : 0;
  const text = done
    ? failed
      ? "Stopped"
      : `${run?.spec.kind === "swap" ? "Swap" : "Rebalance"} done`
    : state?.phase === "find"
      ? "Sealed…"
      : state && state.matched > 0
        ? `${Math.round((state.matched / state.total) * 100)}% matched`
        : "Matching…";

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          ref={autoHide}
          className="phone:pointer-events-none phone:fixed phone:inset-x-0 phone:top-[max(10px,env(safe-area-inset-top))] phone:z-50 phone:flex phone:justify-center"
          initial={{ opacity: 0, y: -24, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -24, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
        >
          <Link
            href="/match"
            aria-label={`${text}. Open details`}
            className={cx(
              "inline-flex h-10.5 items-center gap-2 rounded-[21px] bg-s1 pr-3.5 pl-2.5 text-sm font-semibold transition hover:bg-hov phone:pointer-events-auto phone:h-11 phone:rounded-full phone:border phone:border-bd phone:bg-s2 phone:pr-4 phone:shadow-pop phone:active:scale-95",
              done ? (failed ? "text-neg" : "text-pos") : "text-t1",
            )}
          >
            <span className="relative grid size-5.5 place-items-center">
              <svg className="absolute inset-0 size-full" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9" fill="none" stroke="var(--s2)" strokeWidth={3} />
                <motion.circle
                  cx="12"
                  cy="12"
                  r="9"
                  fill="none"
                  stroke={failed ? "var(--neg)" : done ? "var(--pos)" : "var(--ac)"}
                  strokeWidth={3}
                  strokeLinecap="round"
                  transform="rotate(-90 12 12)"
                  initial={false}
                  animate={{ pathLength: Math.max(0.04, pct / 100) }}
                  transition={{ duration: 0.35, ease: "linear" }}
                />
              </svg>
              {done && <Icon name={failed ? "alert" : "check"} size={14} />}
            </span>
            <span className="hidden min-[561px]:inline phone:inline">{text}</span>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
