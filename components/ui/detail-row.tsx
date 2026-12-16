"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons/icon";
import { cx } from "@/utils/cx";

/** One line of a details breakdown: label on the left, figure on the right. */
export function DetailRow({
  label,
  children,
  good,
  icon,
}: {
  label: string;
  children: ReactNode;
  good?: boolean;
  icon?: ReactNode;
}) {
  return (
    <div className="flex justify-between gap-3 px-1.5 py-1.75 text-sm text-t2">
      <span className="inline-flex items-center gap-1.5">
        {icon}
        {label}
      </span>
      <span className={cx("font-medium whitespace-nowrap tabular-nums", good ? "text-pos" : "text-t1")}>
        {children}
      </span>
    </div>
  );
}

/** "Show details" / "Hide details" toggle with a turning chevron. */
export function DetailsToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="flex items-center gap-1 font-normal whitespace-nowrap text-t2"
    >
      <span>{open ? "Hide details" : "Show details"}</span>
      <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.25 }} className="flex">
        <Icon name="chev-down" size={16} />
      </motion.span>
    </button>
  );
}
