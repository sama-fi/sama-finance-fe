"use client";

import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@/components/icons/icon";
import { TokenStack } from "@/components/token/token-logo";
import { cx } from "@/utils/cx";
import type { Round } from "../types/explorer";
import { usdc } from "../utils/format";
import { Ago } from "./badges";

const COLS =
  "grid grid-cols-[minmax(0,1.2fr)_90px_minmax(0,1.4fr)_1fr_1fr_90px_80px] items-center gap-3 max-[1100px]:grid-cols-[minmax(0,1.2fr)_80px_1fr_80px] max-[600px]:grid-cols-[minmax(0,1fr)_1fr]";

/** Table of closed rounds. */
export function RoundTable({
  rounds,
  empty,
  loading,
}: {
  rounds: Round[];
  empty?: string;
  loading?: boolean;
}) {
  return (
    <div
      role="table"
      aria-label="Rounds"
      className="overflow-hidden rounded-[20px] border border-cardbd bg-s1 px-3 py-2"
    >
      <div role="row" className={cx(COLS, "px-2 pb-2 text-xs font-medium text-t3")}>
        <span>Round</span>
        <span className="max-[600px]:hidden">Transactions</span>
        <span className="max-[1100px]:hidden">Circles</span>
        <span className="text-right">Value</span>
        <span className="text-right max-[1100px]:hidden">Rings</span>
        <span className="max-[1100px]:hidden">Settled in</span>
        <span className="max-[1100px]:hidden">Age</span>
      </div>
      {rounds.map((r) => (
        <Link
          key={r.n}
          role="row"
          href={`/explorer/round/${r.n}`}
          className={cx(
            COLS,
            "rounded-xl border-t border-bd px-2 py-2.5 text-sm tabular-nums transition first:border-0 hover:bg-hov",
          )}
        >
          <span className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-full bg-s2 text-t2">
              <Icon name="blocks" size={16} />
            </span>
            <b className="font-semibold">#{r.n.toLocaleString("en-US")}</b>
          </span>
          <span className="max-[600px]:hidden">{r.txCount}</span>
          <span className="flex items-center gap-2 max-[1100px]:hidden">
            {r.circleIds.slice(0, 3).map((id) => {
              const [a, b] = id.split("-").map((x) => x.toUpperCase());
              return a && b ? (
                <TokenStack key={id} symbols={[a, b]} size={20} overlap="-ml-1.5" ring="ring-s1" />
              ) : null;
            })}
          </span>
          <span className="text-right">{usdc(r.volumeUsd)}</span>
          <span className="text-right text-t3 max-[1100px]:hidden">{r.rings} rings</span>
          <span className="max-[1100px]:hidden">{r.duration} s</span>
          <span className="text-t2 max-[1100px]:hidden">
            <Ago ts={r.ts} />
          </span>
        </Link>
      ))}
      {!rounds.length && loading && (
        <div role="status" aria-label="Loading">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 border-t border-bd px-2 py-3.5 first:border-0">
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3.5 flex-1 max-[600px]:hidden" />
              <Skeleton className="h-3.5 w-16" />
            </div>
          ))}
        </div>
      )}
      {!rounds.length && !loading && <p className="px-2 py-6 text-t3">{empty ?? "No rounds yet."}</p>}
    </div>
  );
}
