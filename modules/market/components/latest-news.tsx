"use client";

import { useId } from "react";
import { useQueries } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/icons/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocalFlag } from "@/lib/hooks/use-local-flag";
import { relativeTime } from "@/lib/format-time";
import { IDX_QUERY_KEY, useFetchNews } from "@/modules/indexer/hooks/useIndexer";
import { getNews } from "@/modules/indexer/utils/api";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { NewsThumbnail } from "./news-thumbnail";
import { recentNews } from "../utils/news";

/** Newest headlines shown at once, across every feed of the pair. */
const MAX_HEADLINES = 5;

const coinPages: Record<string, string> = {
  NVDAX: "https://www.coingecko.com/en/coins/nvidia-xstock#news",
  TSLAX: "https://www.coingecko.com/en/coins/tesla-xstock#news",
};

export function LatestNews({
  scope,
  symbols = [],
}: {
  scope: "home" | "swap" | "rebalance";
  symbols?: string[];
}) {
  const [hidden, setHidden] = useLocalFlag(`newsHidden.${scope}`);
  const content = useId();
  const tokens = [...new Set(symbols.filter((symbol) => symbol !== "USDC"))];
  const feeds = scope === "home" ? [null] : tokens;
  const days = scope === "home" ? undefined : 30;
  const results = useQueries({
    queries: feeds.map((symbol) => ({
      queryKey: days ? [IDX_QUERY_KEY.NEWS, symbol, days] : [IDX_QUERY_KEY.NEWS, symbol],
      queryFn: ({ signal }: { signal: AbortSignal }) => getNews(symbol, signal, days),
      select: (response: Awaited<ReturnType<typeof getNews>>) => response.data,
      enabled: !hidden,
      staleTime: 60_000,
      refetchInterval: hidden ? false : 120_000,
      retry: 1,
    })),
  });
  const now = Date.now();
  const news = recentNews(
    results.flatMap((result) =>
      scope === "home" && result.data?.scope !== "market" ? [] : (result.data?.items ?? []),
    ),
    now,
    days,
  );
  const pending = results.some((result) => result.isPending);
  const failed = results.some((result) => result.isError);
  const legacyMarket = scope === "home" && results[0]?.data && results[0].data.scope !== "market";

  const showMarket = !hidden && scope !== "home" && feeds.length > 0 && !pending && !news.length;
  const market = useFetchNews(null, showMarket);
  const context = showMarket && market.data?.scope === "market" ? recentNews(market.data.items, now) : [];
  const headlines = news.length ? news : context;

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{scope === "home" ? "Latest news" : "Asset news"}</h2>
        <button
          type="button"
          className="flex items-center gap-1 text-xs text-t2 hover:text-t1"
          aria-expanded={!hidden}
          aria-controls={content}
          onClick={() => setHidden(!hidden)}
        >
          {hidden ? "Show" : "Hide"}{" "}
          <Icon name="chev-down" size={14} className={hidden ? "" : "rotate-180"} />
        </button>
      </div>
      <div id={content} hidden={hidden}>
        {tokens.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-t2">
            {tokens.map((token) =>
              coinPages[token] ? (
                <a
                  key={token}
                  href={coinPages[token]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-act hover:underline"
                >
                  {tokenLabel(token)} ↗
                </a>
              ) : (
                <span key={token}>{tokenLabel(token)}</span>
              ),
            )}
          </div>
        )}
        {!!context.length && <h3 className="mt-3 text-xs font-semibold">Market news</h3>}
        {headlines.slice(0, MAX_HEADLINES).map((item) => (
          <a
            key={item.url}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 flex items-start gap-2.5 border-t border-bd pt-2 text-sm hover:text-act"
          >
            {item.image && <NewsThumbnail key={item.image} src={item.image} />}
            <span className="min-w-0 flex-1">
              <b className="line-clamp-2">{item.title}</b>
              <small className="mt-1 block text-xs text-t3">
                {item.source || new URL(item.url).hostname} ·{" "}
                <time dateTime={item.posted_at} title={new Date(item.posted_at).toLocaleString()}>
                  {relativeTime(Date.parse(item.posted_at), now)}
                </time>
              </small>
            </span>
          </a>
        ))}
        {pending && !headlines.length && (
          <div role="status" aria-label="Loading headlines">
            {Array.from({ length: MAX_HEADLINES }, (_, i) => (
              <div key={i} aria-hidden className="mt-2 flex items-start gap-2.5 border-t border-bd pt-2">
                <Skeleton className="h-12 w-16 shrink-0 rounded-lg" />
                <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className="h-3.5 w-4/5" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))}
          </div>
        )}
        {!news.length && !pending && (
          <p role="status" className="mt-3 text-xs text-t2">
            {failed || legacyMarket
                ? "CoinGecko headlines are temporarily unavailable."
                : !feeds.length
                  ? "Select an asset to see related news."
                  : context.length
                    ? "CoinGecko’s asset feed returned no articles for this pair."
                    : `No matching CoinGecko articles in the past ${days ?? 7} days.`}
          </p>
        )}
        {!!news.length && failed && (
          <p role="status" className="mt-2 text-xs text-t2">
            Some feeds couldn’t refresh.
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-t3">
          <a
            href="https://www.coingecko.com/en/news"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            Via CoinGecko
          </a>
        </div>
      </div>
    </Card>
  );
}
