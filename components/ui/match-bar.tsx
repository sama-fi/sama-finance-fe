"use client";

import { motion } from "motion/react";
import { cx } from "@/utils/cx";

const SPRING = { type: "spring", stiffness: 140, damping: 24 } as const;

/** Share of an order matched with people, in percent. The width animates. */
export function MatchBar({ matched, className }: { matched: number; className?: string }) {
  return (
    <div className={cx("flex h-1.5 overflow-hidden rounded-full bg-s2", className)} aria-hidden="true">
      <motion.i
        className="block h-full rounded-full bg-match"
        initial={false}
        animate={{ width: `${matched}%` }}
        transition={SPRING}
      />
    </div>
  );
}
