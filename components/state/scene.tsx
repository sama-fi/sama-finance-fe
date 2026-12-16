"use client";

import { motion, useReducedMotion } from "motion/react";

/** Positions around an ellipse, as keyframes, so SVG circles can orbit without a path library. */
const orbit = (cx: number, cy: number, rx: number, ry: number, phase: number, steps = 36) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = phase + (i / steps) * Math.PI * 2;
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  });

/** Two tokens trade places on a loop: the swap idea. Held still for people who ask for less motion. */
function SwapScene() {
  const reduce = useReducedMotion();
  const a = orbit(120, 70, 84, 30, Math.PI),
    b = orbit(120, 70, 84, 30, 0);
  const t = { duration: 6, ease: "linear" as const, repeat: Infinity };
  return (
    <svg viewBox="0 0 240 140" className="w-full max-w-64" role="img" aria-label="Two tokens trading places">
      <ellipse
        cx="120"
        cy="70"
        rx="84"
        ry="30"
        fill="none"
        stroke="var(--bd)"
        strokeWidth="1.5"
        strokeDasharray="3 6"
      />
      <motion.path
        d="M96 66 L122 66 M114 58 L122 66 L114 74"
        stroke="var(--t3)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        animate={reduce ? undefined : { opacity: [0.25, 1, 0.25] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.path
        d="M144 76 L118 76 M126 84 L118 76 L126 68"
        stroke="var(--t3)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        animate={reduce ? undefined : { opacity: [1, 0.25, 1] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.circle
        r="15"
        fill="var(--ac)"
        initial={{ cx: a[0]!.x, cy: a[0]!.y }}
        animate={reduce ? undefined : { cx: a.map((p) => p.x), cy: a.map((p) => p.y) }}
        transition={t}
      />
      <motion.circle
        r="15"
        fill="var(--t1)"
        initial={{ cx: b[0]!.x, cy: b[0]!.y }}
        animate={reduce ? undefined : { cx: b.map((p) => p.x), cy: b.map((p) => p.y) }}
        transition={t}
      />
    </svg>
  );
}

const BASE = 118;
const TARGET = [66, 44, 52, 30];
const DRIFT = [98, 26, 38, 50];
const BARS = [34, 86, 138, 190];

/** Bars drift away from their target weights, then settle back onto the dashed lines: the rebalance idea. */
function RebalanceScene() {
  const reduce = useReducedMotion();
  const t = { duration: 5.2, ease: "easeInOut" as const, repeat: Infinity, times: [0, 0.35, 0.7, 1] };
  return (
    <svg
      viewBox="0 0 240 140"
      className="w-full max-w-64"
      role="img"
      aria-label="Weights returning to their targets"
    >
      <line x1="16" y1={BASE} x2="224" y2={BASE} stroke="var(--bd)" strokeWidth="1.5" />
      {BARS.map((x, i) => (
        <g key={x}>
          <motion.rect
            x={x}
            width="30"
            rx="8"
            fill={i === 0 ? "var(--ac)" : "var(--s2)"}
            stroke={i === 0 ? "none" : "var(--bd)"}
            initial={{ y: BASE - TARGET[i]!, height: TARGET[i]! }}
            animate={
              reduce
                ? undefined
                : {
                    y: [BASE - DRIFT[i]!, BASE - TARGET[i]!, BASE - TARGET[i]!, BASE - DRIFT[i]!],
                    height: [DRIFT[i]!, TARGET[i]!, TARGET[i]!, DRIFT[i]!],
                  }
            }
            transition={t}
          />
          <line
            x1={x - 5}
            x2={x + 35}
            y1={BASE - TARGET[i]!}
            y2={BASE - TARGET[i]!}
            stroke="var(--t3)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
        </g>
      ))}
    </svg>
  );
}

export function Scene({ kind, className }: { kind: "swap" | "rebalance"; className?: string }) {
  return <div className={className}>{kind === "swap" ? <SwapScene /> : <RebalanceScene />}</div>;
}
