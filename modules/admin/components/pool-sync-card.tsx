"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAdminPoolSync, useRunPoolSync } from "../hooks/useBots";

const ago = (t: number) => {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  return s < 90 ? `${s} s ago` : s < 5400 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
};

/**
 * The Devnet pools are priced once when they are seeded; this keeper swaps each one back to the reference price so a SAMA
 * fill is compared with a pool that is priced like the market, not with a stale one. It runs by itself; Sync now starts a pass.
 */
export function PoolSyncCard({ enabled }: { enabled: boolean }) {
  const q = useAdminPoolSync(enabled);
  const run = useRunPoolSync();
  const s = q.data;
  const last = s?.lastRun;
  return (
    <Card>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Pool prices</h2>
        <div className="flex items-center gap-2">
          {s && <Badge tone={s.running ? "busy" : "steady"}>{s.running ? `Syncing (${s.trigger})` : "Idle"}</Badge>}
          <Button variant="primary" onClick={() => run.mutate()} disabled={!s || s.running || run.isPending}>
            {s?.running ? "Syncing…" : "Sync now"}
          </Button>
        </div>
      </div>
      {!s ? (
        <p className="my-3 text-sm text-t2">
          {q.error ? (q.error as Error).message : "Connecting to the pool keeper…"}
        </p>
      ) : (
        <>
          <p className="text-sm text-t2">
            Moves each Devnet pool back to the reference price so the &ldquo;saved&rdquo; figure compares SAMA with a
            fairly priced pool. Automatic every {Math.round(s.intervalS / 60)} min; a pool is corrected when it is more
            than {s.thresholdBps} bps away.
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <Stat label="Pools in range" value={s.pools ? `${s.pools.withinThreshold} / ${s.pools.total}` : "…"} />
            <Stat label="Median gap" value={s.pools ? `${s.pools.medianBps} bps` : "…"} />
            <Stat label="Largest gap" value={s.pools ? `${s.pools.maxBps} bps` : "…"} />
            <Stat label="Last pass" value={last ? `${ago(last.at)} · ${last.synced} synced` : "none yet"} />
          </dl>
          {last && last.failed > 0 && (
            <p className="mt-3 text-sm text-warn">
              {last.failed} pool{last.failed > 1 ? "s" : ""} could not be synced
              {last.failures[0] ? ` (${last.failures[0].symbol}: ${last.failures[0].error})` : ""}.
            </p>
          )}
          {s.lastError && <p className="mt-3 text-sm text-warn">Last pass failed: {s.lastError}</p>}
          {run.isError && <p className="mt-3 text-sm text-neg">{(run.error as Error).message}</p>}
        </>
      )}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-t3">{label}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
