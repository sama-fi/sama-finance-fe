"use client";

import { cx } from "@/utils/cx";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CircleCreator } from "../components/circle-creator";
import { ShareCircleModal } from "../components/share-circle-modal";
import { Icon } from "@/components/icons/icon";
import { TokenStack } from "@/components/token/token-logo";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { money, waitText } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { CircleBadge } from "../components/circle-badge";
import { ClosedMatches } from "../components/closed-matches";
import { SkeletonPage } from "@/components/ui/skeleton";
import { HowMatchingWorks } from "../components/how-matching-works";
import { useFetchCircle, useFetchChart } from "@/modules/indexer/hooks/useIndexer";
import { HistoryChart, RangeSelect } from "@/modules/charts/components/history-chart";
import { useRange } from "@/modules/charts/hooks/useRange";
import { ratioSeries } from "@/modules/charts/utils/series";
import { compactAmount } from "@/lib/format";
import { SavedFees, SavingsNote } from "../components/saved-fees";
import { useFeeSavings } from "../hooks/useFeeSavings";
import { toCircle } from "../hooks/useCircles";
import type { ClosedMatch } from "../types/circles";
import { shortAddress } from "@/lib/format";

/** The `/circles/[id]` screen: figures, sealed orders in this round, recent matches and how matching works. */
export default function CirclePage({ id }: { id: string }) {
  const q = useFetchCircle(id.toLowerCase());
  const now = useMemo(() => Date.now(), [q.data]);
  const detail = q.data;
  const [range, setRange] = useRange();
  const [sharing, setSharing] = useState(false);
  const chartQ = useFetchChart(id ? id.toUpperCase().split("-") : [], range);
  const chartSeries = chartQ.data?.series ?? {};

  const estimate = useFeeSavings();
  const circle = detail ? toCircle(detail, now, estimate) : null;

  if (q.isPending) return <SkeletonPage rows={4} />;
  if (!circle || !detail) {
    return (
      <Card className="mx-auto my-10 max-w-130">
        <EmptyState
          icon="circles"
          title="Circle not found"
          action={
            <Link href="/circles" className={buttonClass({})}>
              Back to Circles
            </Link>
          }
        >
          No swaps have settled between these tokens on devnet yet.
        </EmptyState>
      </Card>
    );
  }

  const name = `${tokenLabel(circle.a)} ↔ ${tokenLabel(circle.b)}`;
  const matches: ClosedMatch[] = detail.matches.map((m, i) => ({
    sig: m.sig,
    savedUsd: m.savings?.usd,
    comparison: m.savings
      ? `Received ${Number(m.receive) / 10 ** m.savings.buy_decimals} ${m.buy} · Meteora quoted ${Number(m.savings.quote_atoms) / 10 ** m.savings.buy_decimals} ${m.buy} at slot ${m.savings.slot}`
      : undefined,
    id: m.sig + i,
    title: `${m.sell} sold, ${money(m.usd, 2)}`,
    detail: `round ${m.round} · ${shortAddress(m.owner, 4, 4)}`,
    at: m.ts,
  }));
  // An indexer older than this build sends no 24h figure for one Circle: add up the matches of the last day instead.
  const matched24h = Number.isFinite(circle.matchedUsd)
    ? circle.matchedUsd
    : detail.matches.filter((m) => m.ts >= now - 86_400_000).reduce((sum, m) => sum + m.usd, 0);
  const stats: Array<[string, string]> = [
    ["Matched 24h", money(matched24h, 0)],
    ["Matched all time", money(detail.volume_usd, 0)],
    ["Rings settled", String(detail.rings)],
    ["Wallets", String(detail.people)],
  ];

  return (
    <div className="mx-auto w-full max-w-300">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1 text-[13px] font-medium text-t2">
        <Link href="/circles" className="hover:text-t1">
          Circles
        </Link>
        <Icon name="chev-right" size={14} />
        <span className="text-t1">{name}</span>
      </nav>
      <div className="mb-5 flex flex-wrap items-center gap-4 phone:flex-col phone:items-start">
        <TokenStack symbols={[circle.a, circle.b]} size={48} overlap="-ml-3" />
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2.5 text-[26px] leading-tight font-semibold tracking-tight">
            {name}
            <CircleBadge status={circle.status} />
          </h1>
          <p className="mt-1 text-sm text-t2">
            {detail.people} wallets have settled here, {detail.rings} rings so far. Orders are matched
            together when each round closes.
          </p>
          <p className="mt-2 text-sm">
            Saved in 24h · <SavedFees circle={circle} />
          </p>
          <SavingsNote />
          <CircleCreator creator={detail.creator} />
        </div>
        <div className="flex gap-2 phone:w-full">
          <button
            type="button"
            onClick={() => setSharing(true)}
            className={cx(buttonClass({}), "phone:flex-1")}
          >
            <Icon name="external" size={18} />
            Share
          </button>
          <Link
            href={`/swap?from=${circle.a}&to=${circle.b}`}
            className={cx(buttonClass({ variant: "primary" }), "phone:flex-[2]")}
          >
            <Icon name="swap" size={18} />
            Swap in this circle
          </Link>
        </div>
      </div>
      {sharing && (
        <ShareCircleModal
          a={circle.a}
          b={circle.b}
          name={name}
          stats={stats}
          path={`/circles/${id.toLowerCase()}`}
          onClose={() => setSharing(false)}
        />
      )}
      <Card className="mb-4 grid grid-cols-4 gap-4 max-[760px]:grid-cols-2">
        {stats.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1">
            <small className="text-xs text-t3">{label}</small>
            <b className="text-xl font-semibold tabular-nums">{value}</b>
          </div>
        ))}
      </Card>
      <Card className="mb-4">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="mb-1 text-lg font-semibold">Rate history</h2>
            <p className="text-[13px] text-t2">
              1 {tokenLabel(circle.a)} in {tokenLabel(circle.b)} from CoinGecko market prices; SAMA settles at
              the reference price.
            </p>
          </div>
          <RangeSelect range={range} onRange={setRange} />
        </div>
        <HistoryChart
          bare
          loading={chartQ.isLoading}
          points={ratioSeries(chartSeries, circle.a, circle.b)}
          range={range}
          onRange={setRange}
          format={compactAmount}
          label={`${circle.a} in ${circle.b}`}
          empty={
            chartQ.isPending
              ? "Loading the price history…"
              : "CoinGecko has no price history for this pair yet."
          }
          note={
            chartQ.data?.thin?.length
              ? "Thinly traded right now: this shows the latest prices available, not a full range."
              : undefined
          }
        />
      </Card>
      <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] items-start gap-4 max-[900px]:grid-cols-1">
        <div className="flex flex-col gap-4">
          <ClosedMatches matches={matches} />
        </div>
        <HowMatchingWorks />
      </div>
    </div>
  );
}
