"use client";

import { LatestNews } from "@/modules/market/components/latest-news";

import { useCircleSearch } from "@/modules/circles/components/search-provider";
import { FindCounterparty } from "@/modules/circles/components/find-counterparty";
import { useRoundWindow } from "@/modules/order/hooks/useRoundWindow";
import { useMemo, useState } from "react";
import { InfoColumn, OrderPane, TradeGrid } from "@/modules/trade/components/trade-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { editableAmount, maxAmount, money } from "@/lib/format";
import { useLocalFlag } from "@/lib/hooks/use-local-flag";
import { slippagePct, useSettings } from "@/modules/settings/utils/settings";
import { buildQuote } from "@/modules/swap/utils/quote";
import type { SwapMode } from "@/modules/swap/types/swap";
import { useMarketData } from "@/modules/swap/hooks/use-market-data";
import { OpeningSoon } from "@/modules/circles/components/opening-soon";
import { PairHeader } from "@/modules/swap/components/pair-header";
import { PricePanel } from "@/modules/swap/components/price-panel";
import { RecentMatches } from "@/modules/swap/components/recent-matches";
import { useFetchCircle } from "@/modules/indexer/hooks/useIndexer";
import { shortAddress } from "@/lib/format";
import type { PairStats } from "@/modules/swap/types/swap";
import type { RecentMatch } from "@/modules/market/constants/pairs";
import { SwapForm } from "@/modules/swap/components/swap-form";
import { TopPicks } from "@/modules/swap/components/top-picks";
import { PaneTabs } from "@/modules/trade/components/pane-tabs";

type Draft = { from: string; to: string; amount: string; mode: SwapMode };
const INITIAL: Draft = { from: "NVDAX", to: "TSLAX", amount: "", mode: "in" };

/** The `/swap` screen: pair info on the left, the order pane on the right. Owns the form state. */
export default function SwapScreen({
  from,
  to,
  circleReview,
}: {
  from?: string;
  to?: string;
  circleReview?: boolean;
}) {
  const { search } = useCircleSearch();
  const data = useMarketData();
  const round = useRoundWindow().data;
  // `from` and `to` preselect the pair when a screen links here, such as the stock page.
  const [draft, setDraft] = useState<Draft>(() => ({
    ...INITIAL,
    amount: INITIAL.amount,
    from: from && from !== to ? from : INITIAL.from,
    to: to && to !== from ? to : INITIAL.to,
  }));
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [liveHidden, setLiveHidden] = useLocalFlag("swapLiveHidden");
  // One timestamp per render pass keeps every "as of" label on the screen consistent.
  const now = useMemo(() => Date.now(), []);

  const circleId = [draft.from, draft.to]
    .map((x) => x.toLowerCase())
    .sort()
    .join("-");
  const circle = useFetchCircle(circleId).data;
  const pair = useMemo<PairStats>(
    () =>
      circle
        ? {
            status: circle.fills_24h >= 6 ? "busy" : circle.fills_24h >= 2 ? "steady" : "quiet",
            people: circle.people,
            agents: 0,
            matched24h: circle.volume_24h_usd,
            swapsMatched: circle.fills,
            avgSavedPct: 0,
            waitSeconds: 0,
          }
        : {
            status: "none",
            people: 0,
            agents: 0,
            matched24h: 0,
            swapsMatched: 0,
            avgSavedPct: 0,
            waitSeconds: 0,
          },
    [circle],
  );
  const recent = useMemo<RecentMatch[]>(
    () =>
      (circle?.matches ?? []).slice(0, 8).map((m, i) => ({
        id: m.sig + i,
        kind: "match" as const,
        title: `${m.sell} sold for ${m.buy}, ${m.usd.toLocaleString("en-US", { maximumFractionDigits: 0 })}`,
        detail: `round ${m.round} · ${shortAddress(m.owner, 4, 4)}`,
        at: m.ts,
      })),
    [circle],
  );
  const settings = useSettings();
  if (data.isLoading) {
    return (
      <div
        role="status"
        aria-label="Loading"
        className="mx-auto grid w-full max-w-350 grid-cols-[minmax(0,1fr)_380px] gap-x-10 pt-5 narrow:grid-cols-1"
      >
        <div>
          <Skeleton className="h-8 w-56" />
          <Skeleton className="mt-3 h-4 w-80 max-w-full" />
          <Skeleton className="mt-6 h-64 w-full rounded-[20px]" />
        </div>
        <Skeleton className="h-96 w-full rounded-[20px] narrow:mt-6" />
      </div>
    );
  }

  const fromAsset = data.assets.find((asset) => asset.symbol === draft.from);
  const toAsset = data.assets.find((asset) => asset.symbol === draft.to);
  if (!fromAsset || !toAsset) {
    const [first, second] = data.assets;
    const canUseAnotherPair = first && second;
    return (
      <Card className="mx-auto w-full max-w-130">
        <PaneTabs current="swap" />
        {canUseAnotherPair ? (
          <EmptyState
            icon="swap"
            title="Pair unavailable"
            action={
              <Button
                size="sm"
                onClick={() => setDraft({ ...INITIAL, from: first.symbol, to: second.symbol })}
              >
                Use an available pair
              </Button>
            }
          >
            This pair is unavailable in the current trading round.
          </EmptyState>
        ) : (
          <EmptyState
            icon="swap"
            title={data.error ? "Market data unavailable" : "No trading pairs available"}
            action={
              <Button size="sm" onClick={data.refetch}>
                Refresh market data
              </Button>
            }
          >
            Trading is available when market data and at least two tradable tokens are ready.
          </EmptyState>
        )}
      </Card>
    );
  }
  const quote = buildQuote(
    {
      from: draft.from,
      to: draft.to,
      amount: draft.amount,
      mode: draft.mode,
      slippagePct: slippagePct(settings),
    },
    { price: (symbol) => data.bySymbol[symbol]?.price ?? 0, balance: data.balance },
  );
  // The field the user is typing in shows their text; the other shows the computed estimate.
  const sellText = draft.mode === "out" ? editableAmount(quote.sell) : draft.amount;
  const receiveText = draft.mode === "out" ? draft.amount : editableAmount(quote.receive);

  return (
    <TradeGrid solo={liveHidden} news={<LatestNews scope="swap" symbols={[draft.from, draft.to]} />}>
      {!liveHidden && (
        <InfoColumn>
          <PairHeader from={draft.from} to={draft.to} pair={pair} />
          <PricePanel from={fromAsset} to={toAsset} circle={circle} now={now} />
          <div className="mt-4 grid grid-cols-2 gap-4 max-[600px]:grid-cols-1">
            <RecentMatches matches={recent} />
            <OpeningSoon circles={data.openingSoon} />
          </div>
        </InfoColumn>
      )}
      <OrderPane>
        <FindCounterparty
          manualSwap
          order={!quote.error && quote.sell <= data.balance(draft.from) ? quote : undefined}
        />
        {(circleReview || (search?.match && draft.from === search.from && draft.to === search.to)) && (
          <div className="mb-3 rounded-2xl border border-cardbd p-3 text-sm">
            {search?.match && draft.from === search.from && draft.to === search.to && fromAsset.price > 0 ? (
              <>
                <b>Potential Circle match · {money(search.match.usd)}</b>
                {round && (
                  <p className="mt-1">
                    {round.paused
                      ? "Trading paused"
                      : round.open && round.closes_in_s >= 14
                        ? `Round #${round.batch_no} · ${round.closes_in_s}s left`
                        : "Waiting for the next round"}
                  </p>
                )}
                <p className="text-xs text-t2">
                  Both sides need to submit in the same round. Review the current price before signing.
                </p>
                <button
                  className="mt-2 font-semibold underline"
                  onClick={() => {
                    const amount = Math.min(data.balance(draft.from), search.match!.usd / fromAsset.price);
                    const scale = 10 ** fromAsset.decimals;
                    setDraft({ ...draft, mode: "in", amount: String(Math.floor(amount * scale) / scale) });
                  }}
                >
                  Use suggested amount
                </button>
              </>
            ) : (
              "No active match for this pair. Check Circles before trading."
            )}
          </div>
        )}
        <SwapForm
          assets={data.assets}
          quote={quote}
          balance={data.balance}
          sellText={sellText}
          receiveText={receiveText}
          detailsOpen={detailsOpen}
          onToggleDetails={() => setDetailsOpen((o) => !o)}
          liveColumnHidden={liveHidden}
          onToggleLiveColumn={() => setLiveHidden(!liveHidden)}
          onEdit={(mode, amount) => setDraft((d) => ({ ...d, mode, amount }))}
          onMax={() => setDraft((d) => ({ ...d, mode: "in", amount: maxAmount(data.balance(d.from)) }))}
          onFlip={() =>
            setDraft((d) => ({
              from: d.to,
              to: d.from,
              amount: d.mode === "in" ? editableAmount(quote.receive) : editableAmount(quote.sell),
              mode: "in",
            }))
          }
          onPickToken={(side, symbol) =>
            setDraft((d) => {
              // Picking the token that sits on the other side swaps the two instead of creating a same-token pair.
              const other = side === "from" ? d.to : d.from;
              return symbol === other ? { ...d, from: d.to, to: d.from } : { ...d, [side]: symbol };
            })
          }
        />
        {liveHidden && (
          <TopPicks
            assets={data.assets}
            onPick={(symbol) =>
              // The pick becomes the token you receive; picking the one you are selling flips the pair instead.
              setDraft((d) =>
                symbol === d.to
                  ? d
                  : symbol === d.from
                    ? { ...d, from: d.to, to: d.from }
                    : { ...d, to: symbol },
              )
            }
          />
        )}
      </OrderPane>
    </TradeGrid>
  );
}
