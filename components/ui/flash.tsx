"use client";

import { motion } from "motion/react";

/** Text that flashes the accent colour whenever it changes (the key remounts the span). */
export function Flash({ children, good }: { children: string; good?: boolean }) {
  return (
    <motion.span
      key={children}
      initial={{ color: "var(--ac)" }}
      animate={{ color: good ? "var(--pos)" : "var(--t1)" }}
      transition={{ duration: 0.6 }}
    >
      {children}
    </motion.span>
  );
}
