"use client";

import { useId, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/icons/icon";
import { useLocalFlag } from "@/lib/hooks/use-local-flag";
import { relativeTime } from "@/lib/format-time";
import { IDX_QUERY_KEY } from "@/modules/indexer/hooks/useIndexer";
import { getNews } from "@/modules/indexer/utils/api";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { recentNews } from "../utils/news";

export function LatestNews({
  scope,
  symbols = [],
}: {
  scope: "home" | "swap" | "rebalance";
  symbols?: string[];
}) {
  const [hidden, setHidden] = useLocalFlag(`newsHidden.${scope}`);
  const [expanded, setExpanded] = useState(false);
  const content = useId();
  const tokens = [...new Set(symbols.filter((symbol) => symbol !== "USDC"))];
  const feeds = scope === "home" ? [null] : tokens;
  const results = useQueries({
    queries: feeds.map((symbol) => ({
      queryKey: [IDX_QUERY_KEY.NEWS, symbol],
      queryFn: ({ signal }: { signal: AbortSignal }) => getNews(symbol, signal),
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
  );
  const pending = results.some((result) => result.isPending);
  const failed = results.some((result) => result.isError);
  const legacyMarket = scope === "home" && results[0]?.data && results[0].data.scope !== "market";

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
        {tokens.length > 0 && <p className="mt-1 text-xs text-t2">{tokens.map(tokenLabel).join(" · ")}</p>}
        {news.slice(0, expanded ? 5 : 2).map((item) => (
          <a
            key={item.url}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 block border-t border-bd pt-2 text-sm hover:text-act"
          >
            <b className="line-clamp-2">{item.title}</b>
            <small className="mt-1 block text-xs text-t3">
              {item.source || new URL(item.url).hostname} ·{" "}
              <time dateTime={item.posted_at}>{relativeTime(Date.parse(item.posted_at), now)}</time>
            </small>
          </a>
        ))}
        {!news.length && (
          <p role="status" className="mt-3 text-xs text-t2">
            {pending
              ? "Loading headlines…"
              : failed || legacyMarket
                ? "CoinGecko headlines are temporarily unavailable."
                : !feeds.length
                  ? "Select an asset to see related news."
                  : "No headlines in the past 7 days."}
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
          {news.length > 2 && (
            <button
              type="button"
              className="text-act hover:underline"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Show fewer" : "Expand headlines"}
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}
