"use client";

import Link from "next/link";
import { Icon } from "@/components/icons/icon";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { money, tokenAmount } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { LegList } from "@/modules/match/components/leg-list";
import { MatchProgress } from "@/modules/match/components/match-progress";
import { MatchResult } from "@/modules/match/components/match-result";
import { useMatch } from "@/modules/match/components/match-provider";
import { Stepper } from "@/modules/match/components/stepper";
import { SwapStage } from "@/modules/match/components/swap-stage";
import { useRouter } from "next/navigation";

/** The `/match` screen: the live picture of the order that is matching, then what it came to. */
export default function MatchScreen() {
  const { run, state, result, markSeen, clear } = useMatch();
  const { totalUsd } = usePortfolio();
  const router = useRouter();

  if (!run || !state) {
    return (
      <Card className="mx-auto my-10 max-w-130">
        <EmptyState
          icon="swap"
          title="No swap in progress"
          action={
            <Link href="/swap" className={buttonClass({ variant: "primary" })}>
              Go to Swap
            </Link>
          }
        >
          Start a swap and you can watch it match here.
        </EmptyState>
      </Card>
    );
  }

  if (result) {
    return (
      <MatchResult
        run={run}
        result={result}
        totalAfter={totalUsd}
        onRetry={() => {
          const path =
            run.spec.kind === "swap"
              ? `/swap?${new URLSearchParams({ from: run.spec.from, to: run.spec.to })}`
              : "/rebalance";
          clear();
          router.push(path);
        }}
        onLeave={markSeen}
      />
    );
  }

  const swap = run.spec.kind === "swap";
  return (
    <div className="mx-auto max-w-220 pt-10 pb-10 phone:pt-[calc(0.75rem+env(safe-area-inset-top))]">
      <div className="mb-1 hidden items-center justify-between phone:flex">
        <span className="text-sm font-medium text-t2">{swap ? "Swap" : "Rebalance"} in progress</span>
        <button
          type="button"
          aria-label="Keep browsing, I will keep matching"
          onClick={() => router.back()}
          className="grid size-10 place-items-center rounded-full bg-s2 text-t1 transition active:scale-95"
        >
          <Icon name="chev-down" size={20} />
        </button>
      </div>
      <Stepper phase={state.phase} />
      <div className="mt-3 mb-4 flex flex-wrap phone:mb-3 items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] leading-[1.15] font-semibold tracking-tight phone:text-2xl">
            {swap ? "Matching your swap" : `Rebalancing with ${run.legs.length} trades`}
          </h1>
          <p className="mt-1.5 text-[15px] text-t2 phone:text-sm">
            {run.spec.kind === "swap"
              ? `${tokenAmount(run.spec.amount)} ${tokenLabel(run.spec.from)} → ${tokenLabel(run.spec.to)}`
              : money(run.spec.total)}{" "}
            · up to {run.waitMinutes} minutes, you can leave this page
          </p>
        </div>
      </div>
      {swap ? <SwapStage run={run} state={state} /> : <LegList run={run} state={state} />}
      <MatchProgress run={run} state={state} />
      <button
        type="button"
        onClick={() => router.back()}
        className="mx-auto mt-7 mb-2 flex items-center gap-1.5 text-[15px] text-t2 hover:text-t1 phone:hidden"
      >
        Keep browsing, I&apos;ll keep matching
        <Icon name="chev-right" size={16} />
      </button>
    </div>
  );
}
