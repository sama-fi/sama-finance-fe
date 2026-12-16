"use client";

import { useRebalanceReview } from "@/modules/rebalance/hooks/useRebalanceReview";
import { motion } from "motion/react";
import Link from "next/link";
import { Icon } from "@/components/icons/icon";

const tab =
  "inline-flex h-10 items-center rounded-xl px-4 text-[15px] font-medium text-t2 transition hover:text-t1 aria-selected:bg-s1 aria-selected:text-t1 aria-selected:shadow-[inset_0_0_0_1px_var(--cardbd)]";

function ReviewIndicator() {
  const { due } = useRebalanceReview();
  return due ? (
    <span className="ml-2 size-2 rounded-full bg-warn" title="Rebalance ready for review">
      <span className="sr-only">Review recommended</span>
    </span>
  ) : null;
}

/** Swap | Rebalance switch at the top of the order pane, with the market-info toggle on the right. */
export function PaneTabs({
  current,
  columnHidden,
  onToggleColumn,
}: {
  current: "swap" | "rebalance";
  columnHidden?: boolean;
  onToggleColumn?: () => void;
}) {
  return (
    <div className="mb-3 flex gap-1" role="tablist" aria-label="Trade">
      <Link role="tab" href="/swap" className={tab} aria-selected={current === "swap"}>
        Swap
      </Link>
      <Link role="tab" href="/rebalance" className={tab} aria-selected={current === "rebalance"}>
        Rebalance{current === "swap" && <ReviewIndicator />}
      </Link>
      {onToggleColumn && (
        <button
          type="button"
          className="ml-auto inline-grid size-10 place-items-center rounded-xl text-t2 transition hover:bg-s1 hover:text-t1 aria-pressed:text-t1"
          aria-pressed={columnHidden}
          aria-label={columnHidden ? "Show market info" : "Hide market info"}
          title={columnHidden ? "Show market info" : "Hide market info"}
          onClick={onToggleColumn}
        >
          <motion.span
            animate={{ scaleX: columnHidden ? -1 : 1 }}
            transition={{ duration: 0.3 }}
            className="flex"
          >
            <Icon name="sidebar" />
          </motion.span>
        </button>
      )}
    </div>
  );
}
