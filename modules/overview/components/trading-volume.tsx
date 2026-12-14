"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Icon } from "@/components/icons/icon";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { money } from "@/lib/format";
import { getFills } from "@/modules/explorer/utils/api";
import { useFetchActivity } from "@/modules/indexer/hooks/useIndexer";
import { ACTIVITY_LIMIT } from "@/modules/indexer/utils/api";
import { useMasked } from "@/modules/settings/utils/settings";

type Fill = { id: string; usd: number };

function summarize(fills: Fill[]) {
  const amounts = new Map<string, number>();
  for (const fill of fills) {
    if (!Number.isFinite(fill.usd) || fill.usd < 0) return null;
    amounts.set(fill.id, fill.usd);
  }
  let usd = 0;
  for (const amount of amounts.values()) usd += amount;
  return { usd, count: amounts.size };
}

// Activity is capped. Explorer supports offset pagination for wallets with longer histories.
async function fullVolume(address: string, signal: AbortSignal) {
  const fills: Fill[] = [];
  const seen = new Set<string>();
  let offset = 0;
  let total: number | undefined;
  do {
    signal.throwIfAborted();
    const page = await getFills({ address, limit: 100, offset }, signal);
    total ??= page.total;
    if (page.total !== total || !Number.isSafeInteger(total) || !page.items.length) {
      throw new Error("Incomplete wallet history");
    }
    for (const fill of page.items) {
      if (seen.has(fill.id)) throw new Error("Wallet history changed during pagination");
      seen.add(fill.id);
      if (fill.wallet === address && !fill.failed) fills.push(fill);
    }
    offset += page.items.length;
  } while (offset < total);
  return summarize(fills);
}

export function TradingVolume({ address }: { address: string }) {
  const mask = useMasked();
  const activity = useFetchActivity(address);
  const recent = activity.data;
  const capped = recent?.length === ACTIVITY_LIMIT;
  const history = useQuery({
    queryKey: ["wallet-volume", address, recent?.[0]?.id],
    enabled: capped,
    queryFn: ({ signal }) => fullVolume(address, signal),
    staleTime: 300_000,
    retry: false,
  });
  const complete = capped ? history.data : undefined;
  const volume = complete ?? (recent && summarize(recent));
  const partial = capped && !complete;

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-t2">Your trading volume</h2>
        <Link href="/activity" className="inline-flex items-center gap-1 text-xs font-semibold text-act hover:underline">
          Activity <Icon name="chev-right" size={12} />
        </Link>
      </div>
      {activity.isPending ? (
        <Skeleton className="mt-3 h-10 w-36" />
      ) : volume ? (
        <>
          <p className="mt-2 break-words text-[28px] font-semibold tracking-tight tabular-nums">
            {mask(money(volume.usd))} <span className="text-sm font-medium text-t3">USD</span>
          </p>
          <p className="mt-1 text-[13px] text-t2">
            {partial ? "Latest " : "All time · "}{volume.count} settled {volume.count === 1 ? "swap" : "swaps"}
            {activity.isError ? " · Update failed" : partial && history.isFetching ? " · Loading earlier swaps…" : ""}
          </p>
          {partial && history.isError && (
            <button type="button" className="mt-2 text-xs font-semibold text-act" onClick={() => void history.refetch()}>Retry full history</button>
          )}
        </>
      ) : (
        <p className="mt-3 text-sm text-t2">Volume unavailable. <button type="button" className="font-semibold text-act" onClick={() => void activity.refetch()}>Retry</button></p>
      )}
    </Card>
  );
}
