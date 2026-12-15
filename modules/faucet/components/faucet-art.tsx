"use client";

import { motion, useReducedMotion } from "motion/react";

/** A tap with a drop of water forming, falling and landing in a ripple. Decorative, so it is hidden from screen readers. */
export function FaucetArt({ size = 72 }: { size?: number }) {
  const still = useReducedMotion();
  const loop = { duration: 1.9, repeat: Infinity, ease: "easeIn" as const };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      fill="none"
      aria-hidden="true"
      className="shrink-0 overflow-visible"
    >
      {/* pipe, body and spout */}
      <rect x="6" y="9" width="34" height="9" rx="4.5" fill="var(--s2)" />
      <rect x="31" y="6" width="9" height="22" rx="4.5" fill="var(--t3)" />
      <path d="M31 17h22a9 9 0 0 1 9 9v2H44v-3a2 2 0 0 0-2-2h-11Z" fill="var(--t2)" />
      <rect x="44" y="26" width="18" height="6" rx="3" fill="var(--t2)" />
      {/* handle */}
      <rect x="23" y="2" width="26" height="5" rx="2.5" fill="var(--ac)" />
      <rect x="33.5" y="5" width="5" height="4" fill="var(--t3)" />
      {/* the drop swells at the spout, then falls */}
      <motion.path
        d="M53 33c0 0-3.6 4.6-3.6 7a3.6 3.6 0 0 0 7.2 0c0-2.4-3.6-7-3.6-7Z"
        fill="var(--ac)"
        style={{ originX: "53px", originY: "33px" }}
        animate={still ? undefined : { scale: [0.2, 1, 1, 1], y: [0, 0, 22, 30], opacity: [0, 1, 1, 0] }}
        transition={{ ...loop, times: [0, 0.35, 0.8, 1] }}
      />
      {/* ripple where it lands */}
      <motion.ellipse
        cx="53"
        cy="66"
        rx="3"
        ry="1"
        stroke="var(--ac)"
        strokeWidth="1.5"
        animate={still ? undefined : { rx: [2, 2, 11], ry: [0.6, 0.6, 2.6], opacity: [0, 0.9, 0] }}
        transition={{ ...loop, times: [0, 0.8, 1] }}
      />
      <ellipse cx="53" cy="66.5" rx="14" ry="2.4" fill="var(--ac)" opacity="0.12" />
    </svg>
  );
}
