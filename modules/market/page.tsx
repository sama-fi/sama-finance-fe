"use client";

import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { compactMoney } from "@/lib/format";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { MarketToolbar } from "./components/market-toolbar";
import { StockList } from "./components/stock-list";
import type { MarketTab, MarketView } from "./types/market";
import { useStocks } from "./hooks/useStocks";
import { filterStocks } from "./utils/stocks";

/** The `/markets` screen: trending carousel, then every stock with filters and a layout switch. */
export default function MarketsPage() {
  const { balanceOf, priceOf } = usePortfolio();
  const { stocks: all, isLoading, error } = useStocks();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<MarketTab>("traded");
  const [view, setView] = useState<MarketView>("list");

  const volume = all.reduce((s, x) => s + x.volume24h, 0);
  const matched = all.reduce((s, x) => s + x.matched24h, 0);
  const stocks = useMemo(() => filterStocks(all, { query, tab, held: (sym) => balanceOf(sym) * priceOf(sym) }), [all, query, tab, balanceOf, priceOf]);

  return (
    <div className="mx-auto w-full max-w-300">
      <h1 className="text-[26px] font-semibold tracking-tight">Markets</h1>
      <p className="mt-1 mb-6 text-sm text-t2">
        <b className="font-semibold text-t1">{compactMoney(volume)}</b> traded today · <b className="font-semibold text-match">{compactMoney(matched)}</b> matched in SAMA
      </p>
      <MarketToolbar query={query} onQuery={setQuery} tab={tab} onTab={setTab} view={view} onView={setView} />
      {isLoading ? (
        <Card>
          <EmptyState icon="search" title="Loading markets…">
            Reading the asset list from the SAMA API.
          </EmptyState>
        </Card>
      ) : error ? (
        <Card>
          <EmptyState icon="search" title="Markets are unavailable">
            {error.message}
          </EmptyState>
        </Card>
      ) : stocks.length ? (
        <StockList stocks={stocks} view={view} />
      ) : (
        <Card>
          <EmptyState
            icon="search"
            title={query ? `No stocks match "${query}"` : "Nothing here yet"}
            action={
              query ? (
                <Button size="sm" onClick={() => setQuery("")}>
                  Clear search
                </Button>
              ) : undefined
            }
          >
            {query ? "Try a ticker like NVDA or a name like Tesla." : "Swap into a stock and it shows up here."}
          </EmptyState>
        </Card>
      )}
    </div>
  );
}
