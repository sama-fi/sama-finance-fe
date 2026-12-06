"use client";

import { useMemo, useState } from "react";
import { InfoColumn, OrderPane, TradeGrid } from "@/modules/trade/components/trade-layout";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { editableAmount } from "@/lib/format";
import { ASSET_BY_SYMBOL } from "@/modules/market/constants/assets";
import { useLocalFlag } from "@/lib/hooks/use-local-flag";
import { slippagePct, useSettings } from "@/modules/settings/utils/settings";
import { buildQuote } from "@/modules/swap/utils/quote";
import type { SwapMode } from "@/modules/swap/types/swap";
import { useMarketData } from "@/modules/swap/hooks/use-market-data";
import { OpeningSoon } from "@/modules/circles/components/opening-soon";
import { PairHeader } from "@/modules/swap/components/pair-header";
import { PricePanel } from "@/modules/swap/components/price-panel";
import { RecentMatches } from "@/modules/swap/components/recent-matches";
import { SwapForm } from "@/modules/swap/components/swap-form";

type Draft = { from: string; to: string; amount: string; mode: SwapMode };
const INITIAL: Draft = { from: "NVDA", to: "NFLX", amount: "0.80", mode: "in" };

/** The `/swap` screen: pair info on the left, the order pane on the right. Owns the form state. */
export default function SwapScreen({ from, to }: { from?: string; to?: string }) {
  const data = useMarketData();
  // `from` and `to` preselect the pair when a screen links here, such as the stock page.
  const [draft, setDraft] = useState<Draft>(() => ({
    ...INITIAL,
    from: from && from !== to && ASSET_BY_SYMBOL[from] ? from : INITIAL.from,
    to: to && to !== from && ASSET_BY_SYMBOL[to] ? to : INITIAL.to,
  }));
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [liveHidden, setLiveHidden] = useLocalFlag("swapLiveHidden");
  // One timestamp per render pass keeps every "as of" label on the screen consistent.
  const now = useMemo(() => Date.now(), []);

  const settings = useSettings();
  const quote = useMemo(() => {
    if (!data) return null;
    return buildQuote(
      { from: draft.from, to: draft.to, amount: draft.amount, mode: draft.mode, slippagePct: slippagePct(settings) },
      { price: (s) => data.bySymbol[s]?.price ?? 0, balance: data.balance, pair: data.pairStats(draft.from, draft.to) },
    );
  }, [data, draft, settings]);

  if (!data || !quote) {
    return (
      <Card className="mx-auto my-10 max-w-130">
        <EmptyState icon="swap" title="Swap is waiting for the API">
          Prices and batch times come from the SAMA API, which is not connected to this build yet.
        </EmptyState>
      </Card>
    );
  }

  const fromAsset = data.bySymbol[draft.from]!;
  const toAsset = data.bySymbol[draft.to]!;
  // The field the user is typing in shows their text; the other shows the computed estimate.
  const sellText = draft.mode === "out" ? editableAmount(quote.sell) : draft.amount;
  const receiveText = draft.mode === "out" ? draft.amount : editableAmount(quote.receive);

  return (
    <TradeGrid solo={liveHidden}>
      {!liveHidden && (
        <InfoColumn>
          <PairHeader from={draft.from} to={draft.to} pair={quote.pair} />
          <PricePanel from={fromAsset} to={toAsset} pair={quote.pair} now={now} />
          <div className="mt-4 grid grid-cols-2 gap-4 max-[600px]:grid-cols-1">
            <RecentMatches matches={data.recentMatches(draft.from, draft.to, now)} />
            <OpeningSoon circles={data.openingSoon} />
          </div>
        </InfoColumn>
      )}
      <OrderPane>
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
          onMax={() => setDraft((d) => ({ ...d, mode: "in", amount: editableAmount(data.balance(d.from)) }))}
          onFlip={() => setDraft((d) => ({ from: d.to, to: d.from, amount: d.mode === "in" ? editableAmount(quote.receive) : editableAmount(quote.sell), mode: "in" }))}
          onPickToken={(side, symbol) =>
            setDraft((d) => {
              // Picking the token that sits on the other side swaps the two instead of creating a same-token pair.
              const other = side === "from" ? d.to : d.from;
              return symbol === other ? { ...d, from: d.to, to: d.from } : { ...d, [side]: symbol };
            })
          }
          now={now}
        />
      </OrderPane>
    </TradeGrid>
  );
}
