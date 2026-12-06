"use client";

import { useMemo, useState } from "react";
import { OpeningSoon } from "@/modules/circles/components/opening-soon";
import { JobCta, useJob } from "@/modules/match/components/job-cta";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { Cta, Note } from "@/modules/trade/components/cta";
import { PaneTabs } from "@/modules/trade/components/pane-tabs";
import { InfoColumn, OrderPane, TradeGrid } from "@/modules/trade/components/trade-layout";
import { Card } from "@/components/ui/card";
import { Collapse } from "@/components/ui/collapse";
import { DetailRow, DetailsToggle } from "@/components/ui/detail-row";
import { EmptyState } from "@/components/ui/empty-state";
import { Flash } from "@/components/ui/flash";
import { MatchBar } from "@/components/ui/match-bar";
import { useSession } from "@/components/wallet/session-context";
import { clockTime, money } from "@/lib/format";
import { useLocalFlag } from "@/lib/hooks/use-local-flag";
import { env } from "@/lib/env";
import { relativeTime } from "@/lib/format-time";
import { noPairStats } from "@/modules/market/constants/pairs";
import { buildPlan, driftRows, rebalanceInfo, totalDrift } from "@/modules/portfolio/utils/plan";
import { FEE_RATE } from "@/modules/swap/utils/quote";
import { BATCH_MINUTES } from "@/modules/swap/constants/swap";
import { CirclesJoined } from "@/modules/rebalance/components/circles-joined";
import { MixPanel } from "@/modules/rebalance/components/mix-panel";
import { RebalanceReviewModal } from "@/modules/rebalance/components/review-modal";
import { TradesList } from "@/modules/rebalance/components/trades-list";

/** The `/rebalance` screen: how the mix compares with the target on the left, the trades to fix it on the right. */
export default function RebalanceScreen() {
  const { balances, target, setTarget, activities, priceOf } = usePortfolio();
  const { ready, address, signIn } = useSession();
  const job = useJob("rebalance");
  const [editing, setEditing] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [liveHidden, setLiveHidden] = useLocalFlag("swapLiveHidden");
  const now = useMemo(() => Date.now(), []);

  const rows = useMemo(() => driftRows(balances, target, priceOf), [balances, target, priceOf]);
  const plan = useMemo(() => buildPlan(rows, priceOf), [rows, priceOf]);
  const info = useMemo(() => rebalanceInfo(plan, noPairStats), [plan]);
  const sum = rows.reduce((s, r) => s + r.target, 0);
  const sumOk = sum === 100;
  const hasTrades = plan.trades.length > 0 && sumOk;
  const connected = ready && !!address;
  const last = activities.find((a) => a.kind === "rebalance" && !a.failed);

  const step = (symbol: string, delta: number) => setTarget({ ...target, [symbol]: Math.min(100, Math.max(0, (Number(target[symbol]) || 0) + delta)) });

  let cta: React.ReactNode;
  let note: React.ReactNode;
  if (!connected) {
    cta = (
      <Cta disabled={!ready} onClick={signIn}>
        {ready ? "Connect wallet" : "Loading…"}
      </Cta>
    );
    note = "Connect a Solana wallet to rebalance.";
  } else if (!sumOk) {
    cta = <Cta tone="off" disabled>{`Targets add up to ${sum}%`}</Cta>;
    note = "Raise or lower a stock until the targets add up to 100%.";
  } else if (!plan.trades.length) {
    cta = <Cta tone="off" disabled>You&apos;re on target</Cta>;
    note = "Change your target to rebalance again.";
  } else {
    cta = <Cta onClick={() => setReviewing(true)}>Sign and rebalance</Cta>;
    note = `One signature for all ${plan.trades.length} trades. Unmatched parts swap via Jupiter, never below the minimum.`;
  }

  return (
    <TradeGrid solo={liveHidden}>
      {!liveHidden && (
        <InfoColumn>
          <MixPanel rows={rows} off={totalDrift(rows)} info={info} hasTrades={hasTrades} lastRebalanced={last ? relativeTime(last.ts, now) : "Never"} now={now} onEditTarget={() => setEditing(true)} />
          <div className="mt-4 grid grid-cols-2 gap-4 max-[600px]:grid-cols-1">
            <CirclesJoined pairs={info.pairs} />
            <OpeningSoon circles={[]} />
          </div>
        </InfoColumn>
      )}
      <OrderPane>
        <PaneTabs current="rebalance" columnHidden={liveHidden} onToggleColumn={() => setLiveHidden(!liveHidden)} />
        <TradesList editing={editing} disabled={!!job} rows={rows} plan={plan} target={target} sum={sum} onToggleEdit={() => setEditing((e) => !e)} onStep={step} />
        <div className="flex items-center justify-between gap-2.5 px-1.5 pt-4 pb-1.5 text-sm font-medium">
          <span>{hasTrades ? `${plan.trades.length} trades · ${money(info.traded)} to trade` : sumOk ? "Nothing to trade" : "Targets need to add up to 100%"}</span>
          <DetailsToggle open={detailsOpen} onToggle={() => setDetailsOpen((o) => !o)} />
        </div>
        <Collapse open={detailsOpen}>
          <DetailRow label="Minimum value after">{hasTrades ? money(plan.minAfter) : "–"}</DetailRow>
          <DetailRow label="Likely matched in SAMA">
            <Flash>{hasTrades ? `${info.low}–${info.high}%` : "–"}</Flash>
          </DetailRow>
          <MatchBar className="mx-1.5 mt-0.5 mb-2" matched={hasTrades ? info.mid * 100 : 0} jupiter={hasTrades ? 100 - info.mid * 100 : 0} />
          <DetailRow label="Any rest routes via">Jupiter</DetailRow>
          <DetailRow label="Expected saving vs Jupiter" good>
            <Flash good>{hasTrades ? `about ${money(info.savedUsd)}` : "–"}</Flash>
          </DetailRow>
          <DetailRow label="SAMA fee">{hasTrades ? `${(FEE_RATE * 100).toFixed(2)}%  ·  ${money(info.feeUsd)}` : `${(FEE_RATE * 100).toFixed(2)}%`}</DetailRow>
          <DetailRow label="Longest wait">{BATCH_MINUTES} min</DetailRow>
          <DetailRow label="Reference price">CoinGecko · {clockTime(now)}</DetailRow>
        </Collapse>
        {job ? (
          <JobCta job={job} />
        ) : (
          <>
            {cta}
            <Note>{note}</Note>
          </>
        )}
      </OrderPane>
      {reviewing && <RebalanceReviewModal plan={plan} onClose={() => setReviewing(false)} />}
    </TradeGrid>
  );
}

