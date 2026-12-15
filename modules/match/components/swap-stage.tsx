"use client";

import { motion } from "motion/react";
import { Icon } from "@/components/icons/icon";
import { TokenLogo } from "@/components/token/token-logo";
import { useElementSize } from "@/lib/hooks/use-element-size";
import type { MatchRun, RunState } from "@/modules/match/types/match";
import { tokenAmount } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { cx } from "@/utils/cx";

type SwapSpec = Extract<MatchRun["spec"], { kind: "swap" }>;

const LEAD = 1.15; // seconds a chip is on its way before it lands

/**
 * The picture of a swap being matched: your order in the middle, other people's orders arriving on curved paths
 * and locking in. Everything is a function of the round's clock, so
 * `motion` only has to animate between the few discrete states (arriving, landed, failed).
 */
export function SwapStage({ run, state }: { run: MatchRun; state: RunState }) {
  const [ref, { w: W, h: H }] = useElementSize();
  const spec = run.spec as SwapSpec;
  const leg = run.legs[0]!;
  const { t, phase } = state;

  const narrow = W < 640;
  const cx0 = narrow ? 52 : Math.max(150, W * 0.2);
  const cy = H / 2;
  const coreR = narrow ? 40 : 52;
  const rings = narrow ? [coreR + 18, coreR + 48] : [coreR + 14, coreR + 42, coreR + 100, coreR + 165];

  const count = leg.landings.length;
  const gap = Math.min(74, (H - 40) / Math.max(1, count));
  const startX = cx0 + coreR + 12;
  // Chips have a fixed width on phones so they never run past the edge; on desktop they size to their text.
  const chipW = narrow ? Math.min(250, W - startX - 20) : 270;
  const chipX = narrow ? W - chipW - 12 : Math.min(W - chipW - 24, Math.max(startX + 120, W * 0.6));
  const chipStyle = narrow ? { width: chipW } : undefined;
  const chipY = (k: number) => cy + (k - (count - 1) / 2) * gap;

  const landedCount = leg.landings.filter(
    (l) => !l.pending && t >= l.at && !(phase === "failed" && l.at > run.failAt),
  ).length;
  const coreColor =
    phase === "failed"
      ? "var(--neg)"
      : phase === "settle" || phase === "done"
        ? "var(--pos)"
        : "var(--match)";

  const path = (k: number) =>
    `M${startX} ${cy}C${startX + (chipX - startX) * 0.45} ${cy} ${chipX - (chipX - startX) * 0.4} ${chipY(k)} ${chipX} ${chipY(k)}`;

  return (
    <div
      ref={ref}
      className="relative h-100 overflow-hidden rounded-3xl border border-cardbd bg-s1 phone:h-72 max-[700px]:h-72"
      aria-hidden="true"
    >
      {W > 0 && (
        <>
          <svg className="absolute inset-0 size-full">
            {rings.map((r) => (
              <circle key={r} cx={cx0} cy={cy} r={r} fill="none" stroke="var(--bd)" strokeWidth={1} />
            ))}
            {phase === "find" &&
              [0, 1, 2].map((i) => (
                <motion.circle
                  key={i}
                  cx={cx0}
                  cy={cy}
                  fill="none"
                  stroke="var(--match)"
                  strokeWidth={1.5}
                  initial={{ r: coreR + 10, opacity: 0.45 }}
                  animate={{ r: coreR + 10 + Math.max(W, H) * 0.4, opacity: 0 }}
                  transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.6, ease: "easeOut" }}
                />
              ))}
            {leg.landings.map((l, k) => {
              const visible = phase === "failed" && t < l.at - LEAD ? false : t >= l.at - LEAD;
              return (
                <motion.path
                  key={k}
                  d={path(k)}
                  fill="none"
                  stroke="var(--match)"
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  initial={false}
                  animate={{ pathLength: visible ? 1 : 0, opacity: visible ? 1 : 0 }}
                  transition={{ duration: 0.7, ease: "easeOut" }}
                />
              );
            })}
          </svg>

          <div
            className="absolute z-3 flex -translate-x-1/2 -translate-y-13 flex-col items-center gap-0.5 text-center"
            style={{ left: cx0, top: cy }}
          >
            <motion.div
              key={landedCount}
              className="mb-2.5 flex items-center justify-center rounded-full border-2 bg-field"
              style={{ width: coreR * 2, height: coreR * 2 }}
              animate={{ scale: landedCount ? [1, 1.06, 1] : 1, borderColor: coreColor }}
              transition={{ duration: 0.4 }}
            >
              <TokenLogo symbol={spec.from} size={narrow ? 44 : 64} />
            </motion.div>
            <small className="text-sm text-t2">You</small>
            <b className="text-base font-semibold whitespace-nowrap">
              {tokenAmount(spec.amount)} {tokenLabel(spec.from)}
            </b>
          </div>

          {leg.landings.map((l, k) => {
            const visible = phase === "failed" && t < l.at - LEAD ? false : t >= l.at - LEAD;
            const landed = !l.pending && t >= l.at && !(phase === "failed" && l.at > run.failAt);
            const stopped = phase === "failed" && !landed;
            return (
              <motion.div
                key={k}
                className={cx(
                  "absolute top-0 left-0 z-4 flex items-center gap-3 rounded-[20px] border bg-field py-2.5 pr-3.5 pl-2.5 whitespace-nowrap",
                  landed ? "border-[color-mix(in_srgb,var(--match)_45%,transparent)]" : "border-bd",
                )}
                initial={false}
                style={chipStyle}
                animate={{ opacity: visible ? 1 : 0, x: chipX + (visible ? 0 : 18), y: chipY(k) - 28 }}
                transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <TokenLogo symbol={spec.to} size={32} />
                <span>
                  <b className="block text-[15px] font-medium phone:text-sm">{l.wallet}</b>
                  <small
                    className={cx("block text-[13px] phone:text-xs", stopped ? "text-neg" : "text-match")}
                  >
                    {landed
                      ? `${tokenAmount(l.units)} ${tokenLabel(spec.from)} matched`
                      : stopped
                        ? "No fill confirmed"
                        : l.pending
                          ? "Order in this round"
                          : `Matching ${tokenAmount(l.units)} ${tokenLabel(spec.from)}`}
                  </small>
                </span>
                <span className={cx("ml-1.5 flex", stopped ? "text-neg" : "text-match")}>
                  <Icon
                    name={landed ? "check" : stopped ? "alert" : "loading"}
                    size={18}
                    spin={!landed && !stopped}
                  />
                </span>
              </motion.div>
            );
          })}
        </>
      )}
    </div>
  );
}
