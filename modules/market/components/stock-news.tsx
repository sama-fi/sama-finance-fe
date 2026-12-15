"use client";

import { useEffect, useState } from "react";
import { SkeletonLines } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { relativeTime } from "@/lib/format-time";
import { useFetchNews } from "@/modules/indexer/hooks/useIndexer";
import type { NewsArticle } from "@/modules/indexer/types/indexer";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { recentNews } from "../utils/news";

function Articles({ items, now }: { items: NewsArticle[]; now: number }) {
  return items.map((item) => (
    <a
      key={item.url}
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-start gap-3 border-t border-bd py-3 hover:opacity-90"
    >
      {item.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.image}
          alt=""
          width={64}
          height={48}
          className="h-12 w-16 shrink-0 rounded-lg bg-s2 object-cover"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
        />
      )}
      <span className="min-w-0 flex-1">
        <b className="line-clamp-2 text-sm font-semibold">{item.title}</b>
        <small className="mt-0.5 block text-xs text-t3">
          {item.source || new URL(item.url).hostname} ·{" "}
          <time dateTime={item.posted_at} title={new Date(item.posted_at).toLocaleString()}>
            {relativeTime(Date.parse(item.posted_at), now)}
          </time>
        </small>
      </span>
    </a>
  ));
}

export function StockNews({ symbol }: { symbol: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const token = useFetchNews(symbol);
  const articles = recentNews(token.data?.items ?? [], Math.max(now, token.dataUpdatedAt));
  // Older SAMA deployments only support coin_id. Label their SOL feed separately.
  const legacy = !token.data?.scope;
  const showMarket = !token.isPending && articles.length === 0;
  const market = useFetchNews(legacy ? "SOL" : null, showMarket);
  const context = recentNews(market.data?.items ?? [], Math.max(now, market.dataUpdatedAt));
  const busy = token.isFetching || (showMarket && market.isFetching);
  const failed = token.isError || (showMarket && market.isError);
  const fetched = showMarket ? market.data?.fetched_at : token.data?.fetched_at;

  return (
    <Card>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">News</h2>
        <button
          type="button"
          className="py-1 text-xs font-medium text-act hover:underline disabled:text-t3"
          disabled={busy}
          onClick={() => {
            void token.refetch();
            if (showMarket) void market.refetch();
          }}
        >
          {busy ? "Refreshing…" : failed ? "Retry" : "Refresh"}
        </button>
      </div>
      {token.isPending && <SkeletonLines lines={5} className="my-4" />}
      {token.isError && (
        <p role="status" className="mb-3 text-sm text-t2">
          Couldn’t refresh {tokenLabel(symbol)} news.
        </p>
      )}
      <Articles items={articles} now={now} />
      {showMarket && (
        <>
          {!token.isError && (
            <p className="text-sm text-t2">No {tokenLabel(symbol)} news on CoinGecko in the past 7 days.</p>
          )}
          <h3 className="mt-4 mb-2 text-sm font-semibold">
            {legacy ? "Solana network news" : "Crypto market news"}
          </h3>
          {market.isPending ? (
            <SkeletonLines lines={5} className="my-4" />
          ) : (
            <>
              {market.isError && (
                <p role="status" className="text-sm text-t2">
                  Couldn’t refresh market news.
                </p>
              )}
              {!market.isError && !context.length && (
                <p className="text-sm text-t2">No recent headlines available.</p>
              )}
              <Articles items={context} now={now} />
            </>
          )}
        </>
      )}
      <p className="mt-2 text-xs text-t3">
        News via{" "}
        <a
          href="https://www.coingecko.com/en/news"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          CoinGecko
        </a>
        {fetched && Number.isFinite(fetched) ? (
          <>
            {" "}
            · Last fetched{" "}
            <time dateTime={new Date(fetched).toISOString()}>
              {new Date(fetched).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
            </time>
          </>
        ) : null}
      </p>
    </Card>
  );
}
