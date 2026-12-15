"use client";

import { motion } from "motion/react";
import { TokenLogo } from "@/components/token/token-logo";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Caption } from "@/components/ui/list-row";
import { StatGrid } from "@/components/ui/stat-grid";
import { TitleRow, PillButton } from "@/modules/trade/components/trade-layout";
import { clockTime, waitText } from "@/lib/format";
import type { DriftRow, RebalanceInfo } from "@/modules/portfolio/utils/plan";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { cx } from "@/utils/cx";

const SPRING = { type: "spring", stiffness: 140, damping: 24 } as const;

/** One asset: logo, name, a bar of the share now against the target, and what to change. */
function AllocRow({ row, scale }: { row: DriftRow; scale: number }) {
  const rounded = Math.round(row.current);
  const onTarget = rounded === row.target;
  return (
    <div className="grid grid-cols-[22px_58px_minmax(0,1fr)_88px] items-center gap-3 py-1.5 text-[13px] font-medium max-[600px]:grid-cols-[22px_52px_minmax(0,1fr)_80px] max-[600px]:gap-2">
      <TokenLogo symbol={row.symbol} size={22} />
      <span>{tokenLabel(row.symbol)}</span>
      <span
        className="relative h-2"
        role="img"
        aria-label={`${tokenLabel(row.symbol)} ${rounded}% now, target ${row.target}%`}
      >
        <i className="absolute inset-0 rounded-full bg-[color-mix(in_srgb,var(--t1)_6%,transparent)]" />
        <motion.i
          className="absolute top-0 left-0 h-2 rounded-full bg-[color-mix(in_srgb,var(--t1)_16%,transparent)]"
          initial={false}
          animate={{ width: `${(row.target / scale) * 100}%` }}
          transition={SPRING}
        />
        <motion.i
          className="absolute top-0 left-0 h-2 rounded-full bg-t1"
          initial={{ width: 0 }}
          animate={{ width: `${(row.current / scale) * 100}%` }}
          transition={SPRING}
        />
      </span>
      <span className="flex flex-col items-end leading-tight whitespace-nowrap tabular-nums">
        {onTarget ? (
          <>
            <b className="font-medium text-t1">{row.target}%</b>
            <em className="text-xs text-t3 not-italic">on target</em>
          </>
        ) : (
          <>
            <b className="font-medium text-t1">{rounded}%</b>
            <em className="text-xs text-t3 not-italic">
              {row.diff > 0 ? "+" : "−"}
              {Math.round(Math.abs(row.diff))} to {row.target}%
            </em>
          </>
        )}
      </span>
    </div>
  );
}

const list = (rows: DriftRow[]) =>
  rows.length
    ? rows
        .slice(0, 2)
        .map((r) => tokenLabel(r.symbol))
        .join(", ") + (rows.length > 2 ? ` +${rows.length - 2}` : "")
    : "None";

type Props = {
  rows: DriftRow[];
  off: number;
  info: RebalanceInfo;
  hasTrades: boolean;
  breached: boolean;
  lastRebalanced: string;
  now: number;
  onEditTarget: () => void;
};

/** Left column of Rebalance: the title, and how the mix compares with the target. */
export function MixPanel({ rows, off, info, hasTrades, breached, lastRebalanced, now, onEditTarget }: Props) {
  const furthest = rows.reduce((m, r) => (Math.abs(r.diff) > Math.abs(m.diff) ? r : m), rows[0]!);
  const gap = Math.round(Math.abs(furthest.diff));
  const scale = Math.max(
    50,
    Math.ceil(Math.max(...rows.map((r) => Math.max(r.current, r.target))) / 10) * 10,
  );
  const over = rows.filter((r) => r.diff <= -1).sort((x, y) => x.diff - y.diff);
  const under = rows.filter((r) => r.diff >= 1).sort((x, y) => y.diff - x.diff);
  const symbols = hasTrades
    ? rows
        .filter((r) => Math.abs(r.diff) >= 1 && r.symbol !== "USDC")
        .map((r) => r.symbol)
        .slice(0, 4)
    : rows.slice(0, 4).map((r) => r.symbol);
  const needs = off >= 1;

  return (
    <>
      <TitleRow
        symbols={symbols}
        title="Rebalance to your target"
        badge={
          <Badge tone={breached ? "warn" : needs ? "steady" : "busy"}>
            {breached ? "Rebalance recommended" : needs ? "Inside your band" : "On target"}
          </Badge>
        }
        action={<PillButton onClick={onEditTarget}>Edit target</PillButton>}
      >
        {info.pairs.length
          ? `Your trades join ${info.circles} Circle${info.circles > 1 ? "s" : ""} with ${info.people} people in them right now`
          : "Nothing to trade right now."}
      </TitleRow>
      <Card>
        <Caption>Your mix vs target</Caption>
        <div className="flex flex-wrap items-baseline gap-2.5">
          <b className="text-[clamp(22px,2.4vw,27px)] font-semibold tracking-tight tabular-nums">
            {needs ? `${Math.round(off)}% off target` : "On target"}
          </b>
          <span className="text-[13px] font-medium text-t2">
            {gap
              ? `${tokenLabel(furthest.symbol)} is furthest, ${gap}% ${furthest.diff > 0 ? "under" : "over"}`
              : "Every stock matches your target"}
          </span>
        </div>
        <div className="mt-2 flex gap-3.5 text-xs text-t3">
          <Legend className="bg-t1" label="Now" />
          <Legend className="bg-[color-mix(in_srgb,var(--t1)_16%,transparent)]" label="Target" />
        </div>
        <div className="my-4 flex flex-col gap-1.5">
          {rows.map((r) => (
            <AllocRow key={r.symbol} row={r} scale={scale} />
          ))}
        </div>
        <StatGrid
          stats={[
            { label: "Over target", value: list(over) },
            { label: "Under target", value: list(under) },
            { label: "Last rebalanced", value: lastRebalanced },
            { label: "Typical wait", value: hasTrades ? waitText(info.waitSeconds) : "–" },
          ]}
        />
        <div className="mt-3.5 text-[11.5px] text-t3">Prices from CoinGecko · {clockTime(now)}</div>
      </Card>
    </>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <i className={cx("h-2 w-4 rounded-full", className)} />
      {label}
    </span>
  );
}
