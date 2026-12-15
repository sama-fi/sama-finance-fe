"use client";

import { Icon } from "@/components/icons/icon";
import { TokenStack } from "@/components/token/token-logo";
import { relativeTime } from "@/lib/format-time";
import { describeRow } from "@/modules/portfolio/utils/describe";
import type { Activity } from "@/modules/portfolio/types/portfolio";
import { cx } from "@/utils/cx";

/** One line of the history: what happened, how it was matched, and the amounts. Opens the detail. */
export function ActivityRow({
  activity: a,
  now,
  onOpen,
}: {
  activity: Activity;
  now: number;
  onOpen: () => void;
}) {
  const d = describeRow(a);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left transition hover:bg-hov"
    >
      {a.kind === "swap" ? (
        <TokenStack symbols={[a.from[0], a.to[0]]} size={24} overlap="-ml-2" />
      ) : (
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-s2 text-t2">
          <Icon
            name={
              a.kind === "rebalance"
                ? "rebalance"
                : a.kind === "tx"
                  ? "activity"
                  : a.kind === "faucet"
                  ? "water"
                  : a.kind === "deposit"
                    ? "deposit"
                    : "withdraw"
            }
            size={18}
          />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <b className="text-sm font-semibold">{d.title}</b>
        <small className="mt-0.5 truncate text-xs text-t2">{d.sub}</small>
      </span>
      <span className="flex shrink-0 flex-col items-end leading-tight tabular-nums">
        <span
          className={cx(
            "text-sm font-medium",
            d.primaryGood ? "text-pos" : a.kind === "swap" && a.failed ? "text-t3" : "",
          )}
        >
          {d.primary}
        </span>
        <small className="mt-0.5 text-xs text-t3">
          {d.secondary && `${d.secondary} · `}
          {relativeTime(a.ts, now)}
        </small>
      </span>
    </button>
  );
}
