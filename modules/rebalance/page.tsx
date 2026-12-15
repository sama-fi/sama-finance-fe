"use client";

import { LatestNews } from "@/modules/market/components/latest-news";

import { FreeFee } from "@/components/brand/free-fee";
import { useMemo, useState } from "react";
import { useOpeningSoon } from "@/modules/circles/hooks/useOpeningSoon";
import { useCircles } from "@/modules/circles/hooks/useCircles";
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
import { money } from "@/lib/format";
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
import { ABS_BAND_PTS, reviewOrders, type Order } from "@/modules/portfolio/utils/rebalance-engine";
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
  const { circles } = useCircles();
  const info = useMemo(
    () =>
      rebalanceInfo(plan, (a, b) => {
        const c = circles.find((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a));
        return c
          ? {
              ...noPairStats(a, b),
              status: c.status,
              people: c.people,
              matched24h: c.matchedUsd,
              swapsMatched: c.swaps,
            }
          : noPairStats(a, b);
      }),
    [plan, circles],
  );
  const review = useMemo(() => reviewOrders(rows, plan.orders), [rows, plan]);
  const pick = review.recommended;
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
    if (!order && review.repeated) return;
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
            selected.orders.length === plan.orders.length && !plan.scaledBuys && review.fullEnough
              ? address
              : undefined,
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
        No executable orders
      </Cta>
    );
    note = plan.band.breached
      ? "Outside your band. No funded pair meets the $1 minimum."
      : "No trade is needed at the current minimum.";
  } else if (review.repeated && !pick) {
    // Orders that sell the same token are signed one at a time, so the button signs the first step the review points to.
    const first = review.candidates[0]?.order;
    cta = first ? (
      <Cta
        id="rebalance-cta"
        tone={signing ? "busy" : "primary"}
        disabled={signing || otherSigning}
        aria-busy={signing}
        onClick={() => sign(first)}
      >
        {signing ? (
          <>
            <Spinner />
            {status || "Working…"}
          </>
        ) : (
          <>
            Sign {first.from} → {first.to} · {money(first.usd)}
          </>
        )}
      </Cta>
    ) : (
      <Cta
        disabled={signing || otherSigning}
        onClick={() => document.getElementById("order-review")?.scrollIntoView({ block: "center" })}
      >
        Review individual orders
      </Cta>
    );
    note = first
      ? "First step of the plan. Re-check your balances after it settles."
      : "Sign one, then re-check after it settles.";
  } else {
    cta = (
      <Cta
        id="rebalance-cta"
        tone={signing ? "busy" : "primary"}
        disabled={signing || otherSigning}
        aria-busy={signing}
        onClick={() => sign(pick?.order)}
      >
        {signing ? (
          <>
            <Spinner />
            {status || "Working…"}
          </>
        ) : pick ? (
          <>
            Sign {pick.order.from} → {pick.order.to} · {money(pick.order.usd)}
          </>
        ) : plan.orders.length > 1 ? (
          "Sign all orders"
        ) : (
          "Rebalance"
        )}
      </Cta>
    );
    note = pick
      ? "One signature. Check your allocation again if the order fills partially."
      : `${review.within ? "Inside your band. Trading is optional. " : ""}${plan.orders.length} sealed order${plan.orders.length === 1 ? "" : "s"}, one signature each.`;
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
            breached={plan.band.breached}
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
            <div className="flex items-center justify-between gap-3">
              <strong className="text-sm text-t1" role="status">
              {blocked ||
                (!sumOk
                  ? "Check target weights"
                  : plan.band.breached && !hasTrades
                    ? "Outside your band · no executable orders"
                    : due
                      ? trigger === "quarterly"
                        ? "Quarterly review due"
                        : "Drift above 5 points"
                      : "Monitoring your allocation")}
            </strong>
              <label className="flex shrink-0 items-center gap-1.5 font-medium text-t1">
                <input
                  type="checkbox"
                  checked={quarterly}
                  onChange={() => {
                    if (!toggleQuarterly()) toast.show("Could not save this schedule.", { error: true });
                  }}
                />
                Quarterly review
              </label>
            </div>
            <p className="mt-1">
              Orders are prepared when a weight drifts more than {ABS_BAND_PTS} points from target, and you sign each
              one.
              {quarterly && (
                <>
                  {" "}
                  Next review {new Date(next).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" })}{" "}
                  UTC, saved in this browser.
                </>
              )}
            </p>
            <p className="mt-1 text-[11px] opacity-80">
              Rebalancing manages exposure. It cannot guarantee higher returns.
            </p>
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
        <section className="mt-3 overflow-hidden rounded-2xl border border-cardbd text-sm">
          <div className="flex items-center justify-between gap-2.5 px-4 py-3 font-medium">
            <span>
              {hasTrades
                ? `Full plan · ${plan.orders.length} order${plan.orders.length === 1 ? "" : "s"} · ${money(info.traded)}`
                : sumOk
                  ? "Nothing to trade"
                  : "Targets need to add up to 100%"}
            </span>
            <DetailsToggle open={detailsOpen} onToggle={() => setDetailsOpen((o) => !o)} />
          </div>
          <Collapse open={detailsOpen}>
            <div className="px-2.5 pb-2">
              <DetailRow label="Minimum if all orders fill">{hasTrades ? money(plan.minAfter) : "–"}</DetailRow>
              <DetailRow label="Rebalance band">{`±${ABS_BAND_PTS} pts`}</DetailRow>
              <DetailRow label="Sealed orders">{hasTrades ? String(plan.orders.length) : "–"}</DetailRow>
              <DetailRow label="SAMA fee">
                <FreeFee />
              </DetailRow>
              <DetailRow label="Reference price">CoinGecko</DetailRow>
              <DetailRow label="Estimates">Assume unchanged prices · pp = percentage points</DetailRow>
            </div>
          </Collapse>
          {connected && !blocked && hasTrades && !editing && (
            <div className="border-t border-cardbd px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <b>
                  {review.within
                    ? "Inside your band"
                    : pick
                      ? "One order can bring you back in range"
                      : review.fullEnough
                        ? "Several orders needed"
                        : "The full plan may leave a gap"}
                </b>
                {review.repeated && (
                  <span className="shrink-0 rounded-full border border-cardbd px-2 py-0.5 text-[11px] font-medium text-warn">
                    One at a time
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-t2">
                Largest gap{" "}
                <b className="font-semibold text-t1 tabular-nums">
                  {review.current.toFixed(2)} pp → {review.full.toFixed(2)} pp
                </b>{" "}
                if every order fills at its minimum
              </p>
              {((!pick && !review.within && review.repeated && review.candidates[0]) || pick || review.repeated) && (
                <details className="group mt-1.5 text-xs text-t2">
                  <summary className="flex cursor-pointer list-none items-center gap-1 font-medium hover:text-t1 [&::-webkit-details-marker]:hidden">
                    <span aria-hidden className="transition-transform group-open:rotate-90">
                      ›
                    </span>
                    Details
                  </summary>
                  <div className="mt-1.5 space-y-1 pl-3">
                    {!pick && !review.within && review.repeated && review.candidates[0] && (
                      <p>
                        Start with{" "}
                        <span className="font-medium text-t1">
                          {review.candidates[0].order.from} → {review.candidates[0].order.to} ·{" "}
                          {money(review.candidates[0].order.usd)}
                        </span>
                      </p>
                    )}
                    {pick && (
                      <p>
                        <span className="font-medium text-t1">
                          {pick.order.from} → {pick.order.to} · {money(pick.order.usd)}
                        </span>
                        . At minimum receive the gap is {pick.minimumGap.toFixed(2)} pp for a full fill or{" "}
                        {pick.halfGap.toFixed(2)} pp for a half fill.
                      </p>
                    )}
                    {review.repeated && <p>These orders sell the same token, so each is signed separately.</p>}
                  </div>
                </details>
              )}
              {pick && !review.repeated && plan.orders.length > 1 && (
                <button
                  type="button"
                  className="mt-2 font-medium text-act disabled:opacity-50"
                  disabled={!!job || matching || signing || otherSigning}
                  onClick={() => sign()}
                >
                  Sign all {plan.orders.length} orders · {money(plan.total)}
                </button>
              )}
            </div>
          )}
          {connected && !blocked && hasTrades && !editing && (
            <OrderReview
              key={address}
              input={advisorInput}
              priceOf={priceOf}
              disabled={!!job || matching || signing || otherSigning}
              onSign={sign}
            />
          )}
        </section>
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
