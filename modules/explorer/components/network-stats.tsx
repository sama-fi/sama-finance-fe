"use client";

import type { IconName } from "@/components/icons/icon";
import { Icon } from "@/components/icons/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { useFetchStats } from "@/modules/indexer/hooks/useIndexer";
import { useRounds } from "../hooks/useExplorer";
import { usdc } from "../utils/format";
import { Ago } from "./badges";
import type { ReactNode } from "react";

function StatCard({
  icon,
  label,
  value,
  note,
  rows,
}: {
  icon: IconName;
  label: string;
  value: ReactNode;
  note?: ReactNode;
  rows: Array<[string, ReactNode]>;
}) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-s2 text-t2">
          <Icon name={icon} size={20} />
        </span>
        <div className="flex flex-col leading-tight">
          <small className="text-xs text-t3">{label}</small>
          <span className="flex items-baseline gap-2">
            <b className="text-xl font-semibold tabular-nums">{value}</b>
            {note && <span className="text-xs text-t2">{note}</span>}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
        {rows.map(([a, b]) => (
          <div key={a} className="flex flex-col leading-tight">
            <small className="text-xs text-t3">{a}</small>
            <b className="text-sm font-semibold tabular-nums">{b}</b>
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Four cards of network figures: transactions, the latest round, matched volume and Circles. */
export function NetworkStats() {
  const statsQ = useFetchStats();
  const stats = statsQ.data;
  const rounds = useRounds(10).data?.items ?? [];
  const round = rounds[0];
  const dur = rounds.length ? rounds.reduce((s, r) => s + r.duration, 0) / rounds.length : 0;
  if (statsQ.isPending)
    return (
      <div
        role="status"
        aria-label="Loading"
        className="grid grid-cols-4 gap-4 max-[1100px]:grid-cols-2 max-[600px]:grid-cols-1"
      >
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-xl" />
              <div className="flex flex-col gap-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-5 w-20" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-8" />
              <Skeleton className="h-8" />
            </div>
          </Card>
        ))}
      </div>
    );
  const n = (v?: number) => (v ?? 0).toLocaleString("en-US");

  return (
    <div className="grid grid-cols-4 gap-4 max-[1100px]:grid-cols-2 max-[600px]:grid-cols-1">
      <StatCard
        icon="swap"
        label="Total transactions"
        value={n(stats?.txs)}
        note={`${n(stats?.rings_24h)} rings today`}
        rows={[
          ["Fills per minute", n(stats?.fills_1m)],
          ["Wallets", n(stats?.wallets)],
          ["New wallets, 24h", n(stats?.new_wallets_24h)],
          ["Circles", n(stats?.circles)],
        ]}
      />
      <StatCard
        icon="blocks"
        label="Latest round"
        value={round ? `#${round.n.toLocaleString("en-US")}` : "–"}
        note={round && <Ago ts={round.ts} />}
        rows={[
          ["Between rounds", stats?.avg_round_gap_s ? `${stats.avg_round_gap_s} s` : "–"],
          ["Settles in", `${dur.toFixed(0)} s`],
          ["Orders in it", round?.txCount ?? 0],
          ["Rounds so far", n(stats?.rounds)],
        ]}
      />
      <StatCard
        icon="merge"
        label="Matched in 24 hours"
        value={usdc(stats?.volume_24h_usd ?? 0)}
        note="value sold in rings"
        rows={[
          ["Matched in rings", "100%"],
          ["Sent to Jupiter", "–"],
          ["All time", usdc(stats?.volume_usd ?? 0)],
          ["Orders placed", n(stats?.orders)],
        ]}
      />
      <StatCard
        icon="circles"
        label="Active Circles"
        value={n(stats?.circles)}
        note="settled on devnet"
        rows={[
          ["Rings settled", n(stats?.rings)],
          ["Rings, 24h", n(stats?.rings_24h)],
          ["Rounds", n(stats?.rounds)],
          ["Program", "devnet"],
        ]}
      />
    </div>
  );
}
