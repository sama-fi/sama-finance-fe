"use client";

import { useEffect, useMemo, useState } from "react";
import { ShowMore } from "@/modules/explorer/components/show-more";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton, SkeletonList } from "@/components/ui/skeleton";
import { compactMoney } from "@/lib/format";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { MarketToolbar } from "./components/market-toolbar";
import { useRoundWindow } from "@/modules/order/hooks/useRoundWindow";
import { TrendingCarousel } from "./components/trending-carousel";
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

  const [shown, setShown] = useState(60);
  const fills = all.reduce((s, x) => s + (x.fills24h ?? 0), 0);
  const matched = all.reduce((s, x) => s + x.matched24h, 0);
  const stocks = useMemo(
    () => filterStocks(all, { query, tab, held: (sym) => balanceOf(sym) * priceOf(sym) }),
    [all, query, tab, balanceOf, priceOf],
  );

  // A new search or tab starts the list from the top again.
  useEffect(() => setShown(60), [query, tab]);
  // Trending in SAMA: what settled the most in the last 24 hours; stocks with no matches yet are ranked by how far they moved.
  const tradable = useRoundWindow().data?.tradable;
  const trending = useMemo(
    () =>
      all
        .filter((s) => !tradable || tradable.includes(s.symbol))
        .sort((a, b) => b.matched24h - a.matched24h || Math.abs(b.change24h) - Math.abs(a.change24h))
        .slice(0, 12),
    [all, tradable],
  );

  return (
    <div className="mx-auto w-full max-w-300">
      <h1 className="text-[26px] font-semibold tracking-tight">Markets</h1>
      <p className="mt-1 mb-6 text-sm text-t2">
        {all[0]?.fills24h == null ? (
          "Checking 24h matches…"
        ) : (
          <>
            <b className="font-semibold text-t1">{fills.toLocaleString("en-US")}</b> stock fills ·{" "}
            <b className="font-semibold text-match">{compactMoney(matched)}</b> matched in SAMA over 24h
          </>
        )}
      </p>
      {isLoading && (
        <section className="mb-7" aria-hidden>
          <Skeleton className="mb-3 h-6 w-44" />
          <div className="flex gap-3 overflow-hidden">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-28 w-52 shrink-0 rounded-[20px]" />
            ))}
          </div>
        </section>
      )}
      {trending.length >= 4 && (
        <section className="mb-7">
          <h2 className="mb-3 text-lg font-semibold">Trending in SAMA</h2>
          <TrendingCarousel stocks={trending} />
        </section>
      )}
      <MarketToolbar query={query} onQuery={setQuery} tab={tab} onTab={setTab} view={view} onView={setView} />
      {isLoading ? (
        <SkeletonList rows={10} />
      ) : error ? (
        <Card>
          <EmptyState icon="search" title="Markets are unavailable">
            {error.message}
          </EmptyState>
        </Card>
      ) : stocks.length ? (
        <>
          <StockList stocks={stocks.slice(0, shown)} view={view} />
          <ShowMore
            shown={Math.min(shown, stocks.length)}
            total={stocks.length}
            onMore={() => setShown((n) => n + 60)}
          />
        </>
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
            {query
              ? "Try a ticker like NVDA or a name like Tesla."
              : "Swap into a stock and it shows up here."}
          </EmptyState>
        </Card>
      )}
    </div>
  );
}
