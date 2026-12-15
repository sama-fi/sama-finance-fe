"use client";

import { LatestNews } from "@/modules/market/components/latest-news";

import { FreeFee } from "@/components/brand/free-fee";
import Link from "next/link";
import { env } from "@/lib/env";
import { useMemo, useState } from "react";
import { useOpeningSoon } from "@/modules/circles/hooks/useOpeningSoon";
import { OpeningSoon } from "@/modules/circles/components/opening-soon";
import { JobCta, useJob } from "@/modules/match/components/job-cta";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { Cta, Note } from "@/modules/trade/components/cta";
import { PaneTabs } from "@/modules/trade/components/pane-tabs";
import { InfoColumn, OrderPane, TradeGrid } from "@/modules/trade/components/trade-layout";
import { OrderReview } from "./components/order-review";
import { Collapse } from "@/components/ui/collapse";
import { DetailRow, DetailsToggle } from "@/components/ui/detail-row";
import { EmptyState } from "@/components/ui/empty-state";
import { useSession } from "@/components/wallet/session-context";
import { clockTime, money } from "@/lib/format";
import { useLocalFlag } from "@/lib/hooks/use-local-flag";
import { useRebalanceReview } from "./hooks/useRebalanceReview";
import { relativeTime } from "@/lib/format-time";
import { noPairStats } from "@/modules/market/constants/pairs";
import { singleOrderPlan, rebalanceInfo, totalDrift } from "@/modules/portfolio/utils/plan";
import { CirclesJoined } from "@/modules/rebalance/components/circles-joined";
import { MixPanel } from "@/modules/rebalance/components/mix-panel";
import { TradesList } from "@/modules/rebalance/components/trades-list";
import { AdvisorCard } from "@/modules/rebalance/components/advisor-card";
import { useMarketRead } from "@/modules/rebalance/hooks/useMarketRead";
import { ABS_BAND_PTS, type Order } from "@/modules/portfolio/utils/rebalance-engine";
import { describeTxError } from "@/lib/tx-error";
import { useToast } from "@/components/shell/toast-provider";
import { Spinner } from "@/components/ui/spinner";
import { signingStore, useSigning } from "@/modules/match/utils/signing";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { useMatch } from "@/modules/match/components/match-provider";
import { submitRebalance } from "@/modules/rebalance/utils/submit-rebalance";

/** The `/rebalance` screen: how the mix compares with the target on the left, the trades to fix it on the right. */
export default function RebalanceScreen() {
  const opening = useOpeningSoon();
  const { balances, target, setTarget, priceOf } = usePortfolio();
  const { ready, address, signIn, signAndSend } = useSession();
  const toast = useToast();
  const match = useMatch();
  const { bySymbol } = useAssets();
  const job = useJob("rebalance");
  const [editing, setEditing] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const { mine: signing, other: otherSigning, status } = useSigning("rebalance");
  const [liveHidden, setLiveHidden] = useLocalFlag("swapLiveHidden");
  const { now, rows, plan, last, due, blocked, trigger, quarterly, next, toggleQuarterly } =
    useRebalanceReview();
  const info = useMemo(() => rebalanceInfo(plan, noPairStats), [plan]);
  const untracked = useMemo(
    () =>
      Object.entries(balances)
        .filter(([symbol]) => !(symbol in target))
        .map(([symbol, amount]) => ({ symbol, usd: amount * priceOf(symbol) }))
        .filter((u) => u.usd >= 1),
    [balances, target, priceOf],
  );
  const { market, loading: marketLoading } = useMarketRead(rows, priceOf);
  const advisorInput = useMemo(
    () => ({ rows, plan, target, untracked, market, review: trigger }) as const,
    [rows, plan, target, untracked, market, trigger],
  );
  const sum = rows.reduce((s, r) => s + r.target, 0);
  const sumOk = sum === 100;
  const hasTrades = plan.trades.length > 0 && sumOk;
  const connected = ready && !!address;
  const matching = !!match.run && (!match.result || match.routing);

  async function sign(order?: Order) {
    if (signingStore.get() || matching || job || !connected || !address || blocked || !sumOk || editing)
      return;
    const selected = order ? singleOrderPlan(plan, order, priceOf) : plan;
    signingStore.set({ kind: "rebalance", status: "Confirm in your wallet…" });
    try {
      const { placed, notice } = await submitRebalance(
        selected,
        {
          address,
          signAndSend,
          bySymbol,
          onStatus: (text) => signingStore.set({ kind: "rebalance", status: text }),
        },
        priceOf,
      );
      match.start(
        {
          kind: "rebalance",
          fullPlanOwner:
            selected.orders.length === plan.orders.length && !plan.scaledBuys ? address : undefined,
          trades: selected.trades,
          total: selected.total,
          minAfter: selected.minAfter,
          prices: Object.fromEntries(selected.trades.map((t) => [t.symbol, priceOf(t.symbol)])),
          expectedOrders: selected.orders.length,
          submissionNotice: notice,
        },
        { placed },
      );
    } catch (e) {
      toast.show(describeTxError(e), { error: true });
    } finally {
      signingStore.set(null);
    }
  }

  const step = (symbol: string, delta: number) =>
    setTarget({ ...target, [symbol]: Math.min(100, Math.max(0, (Number(target[symbol]) || 0) + delta)) });

  let cta: React.ReactNode;
  let note: React.ReactNode;
  if (!connected) {
    cta = (
      <Cta disabled={!ready} onClick={signIn}>
        {ready ? "Connect wallet" : "Loading…"}
      </Cta>
    );
    note = "Connect a Solana wallet to rebalance.";
  } else if (matching && match.run?.spec.kind === "swap") {
    cta = (
      <Cta tone="off" disabled>
        Swap in progress
      </Cta>
    );
    note = "You can start a rebalance after your swap finishes.";
  } else if (blocked || editing) {
    cta = (
      <Cta tone="off" disabled>
        {blocked || "Finish editing to review"}
      </Cta>
    );
  } else if (!sumOk) {
    cta = <Cta tone="off" disabled>{`Targets add up to ${sum}%`}</Cta>;
    note = "Raise or lower a stock until the targets add up to 100%.";
  } else if (!plan.trades.length) {
    cta = (
      <Cta tone="off" disabled>
        You&apos;re on target
      </Cta>
    );
    note = "Change your target to rebalance again.";
  } else {
    cta = (
      <Cta
        id="rebalance-cta"
        tone={signing ? "busy" : "primary"}
        disabled={signing || otherSigning}
        aria-busy={signing}
        onClick={() => sign()}
      >
        {signing ? (
          <>
            <Spinner />
            {status || "Working…"}
          </>
        ) : plan.orders.length > 1 ? (
          "Sign all orders"
        ) : (
          "Rebalance"
        )}
      </Cta>
    );
    note = `${due ? "" : "You are inside your band, so rebalancing now is optional. "}${plan.orders.length} sealed order${plan.orders.length === 1 ? "" : "s"}, one signature each.`;
  }

  return (
    <TradeGrid
      solo={liveHidden}
      news={
        <LatestNews
          scope="rebalance"
          symbols={
            plan.trades.length ? plan.trades.map((trade) => trade.symbol) : rows.map((row) => row.symbol)
          }
        />
      }
    >
      {!liveHidden && (
        <InfoColumn>
          <MixPanel
            rows={rows}
            off={totalDrift(rows)}
            info={info}
            hasTrades={hasTrades}
            breached={due}
            lastRebalanced={last ? relativeTime(last, now) : "No local record"}
            now={now}
            onEditTarget={() => setEditing(true)}
          />
          <div className="mt-4 grid grid-cols-2 gap-4 max-[600px]:grid-cols-1">
            <CirclesJoined pairs={info.pairs} />
            <OpeningSoon circles={opening} />
          </div>
        </InfoColumn>
      )}
      <OrderPane>
        <PaneTabs
          current="rebalance"
          columnHidden={liveHidden}
          onToggleColumn={() => setLiveHidden(!liveHidden)}
        />
        {connected && (
          <div className="mb-3 rounded-2xl border border-cardbd p-3 text-xs text-t2">
            <strong className="text-sm text-t1" role="status">
              {blocked ||
                (!sumOk
                  ? "Check target weights"
                  : due
                    ? trigger === "quarterly"
                      ? "Quarterly review due"
                      : "Drift above 5 points"
                    : "Monitoring your allocation")}
            </strong>
            <p className="mt-1">
              Orders are prepared automatically when any weight moves more than {ABS_BAND_PTS} percentage
              points from target. You sign each order.
            </p>
            <label className="mt-2 flex items-center gap-2 font-medium text-t1">
              <input
                type="checkbox"
                checked={quarterly}
                onChange={() => {
                  if (!toggleQuarterly()) toast.show("Could not save this schedule.", { error: true });
                }}
              />
              Also review every quarter
            </label>
            {quarterly && (
              <p className="mt-1">
                Review date ·{" "}
                {new Date(next).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" })} UTC ·
                Saved in this browser
              </p>
            )}
            <p className="mt-2">Rebalancing manages exposure. It cannot guarantee higher returns.</p>
          </div>
        )}
        <TradesList
          editing={editing}
          disabled={!!job || signing}
          rows={rows}
          plan={plan}
          target={target}
          sum={sum}
          onToggleEdit={() => setEditing((e) => !e)}
          onStep={step}
        />
        <div className="flex items-center justify-between gap-2.5 px-1.5 pt-4 pb-1.5 text-sm font-medium">
          <span>
            {hasTrades
              ? `${plan.trades.length} trades · ${money(info.traded)} to trade`
              : sumOk
                ? "Nothing to trade"
                : "Targets need to add up to 100%"}
          </span>
          <DetailsToggle open={detailsOpen} onToggle={() => setDetailsOpen((o) => !o)} />
        </div>
        <Collapse open={detailsOpen}>
          <DetailRow label="Minimum if all orders fill">{hasTrades ? money(plan.minAfter) : "–"}</DetailRow>
          <DetailRow label="Rebalance band">{`±${ABS_BAND_PTS} pts`}</DetailRow>
          <DetailRow label="Sealed orders">{hasTrades ? String(plan.orders.length) : "–"}</DetailRow>
          <DetailRow label="SAMA fee">
            <FreeFee />
          </DetailRow>
          <DetailRow label="Reference price">CoinGecko · {clockTime(now)}</DetailRow>
        </Collapse>
        {connected && !blocked && hasTrades && !editing && (
          <OrderReview
            key={address}
            input={advisorInput}
            priceOf={priceOf}
            disabled={!!job || matching || signing || otherSigning}
            onSign={sign}
          />
        )}
        {due && !editing && !job && env.cluster === "devnet" && (
          <Link
            href="/circles#circle-search"
            className="mb-3 block text-center text-sm font-semibold underline"
          >
            Find a Circle partner with AI
          </Link>
        )}
        {job ? (
          <JobCta job={job} />
        ) : (
          <>
            {cta}
            <Note>{note}</Note>
          </>
        )}
        {sumOk && connected && !blocked && !editing && (
          <div className="mt-4">
            <AdvisorCard
              compact
              input={advisorInput}
              marketLoading={marketLoading}
              onApplyTarget={setTarget}
              onReview={() =>
                document
                  .getElementById("order-review")
                  ?.scrollIntoView({ behavior: "smooth", block: "center" })
              }
            />
          </div>
        )}
      </OrderPane>
    </TradeGrid>
  );
}
