"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

/** Region whose height animates to and from `auto`. */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <motion.div
      initial={false}
      animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
      transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
      className="overflow-hidden"
      aria-hidden={!open}
    >
      {children}
    </motion.div>
  );
}
