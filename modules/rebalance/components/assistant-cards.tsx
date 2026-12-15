"use client";

import Link from "next/link";
import { useMemo } from "react";
import { compactMoney, price, pct, signClass } from "@/lib/format";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { useCircles } from "@/modules/circles/hooks/useCircles";
import { useFetchChart } from "@/modules/indexer/hooks/useIndexer";
import { Spark } from "@/modules/market/components/spark";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { cx } from "@/utils/cx";
import { relativeTime } from "@/lib/format-time";
import { useFetchNews } from "@/modules/indexer/hooks/useIndexer";
import { recentNews } from "@/modules/market/utils/news";
import { technical, technicalRating } from "@/modules/rebalance/utils/signals";

export type AssistantCard =
  | { kind: "circles" | "news"; symbol: string | null }
  | { kind: "price" | "gauge"; symbol: string };

// The chat message wraps every card in one bordered box together with its caption, so the card itself is flat.
const box = "text-[13px]";
const link = "font-medium text-act underline-offset-4 hover:underline";

/** The busiest Circles by what was matched in the last 24 hours, optionally only those that include one token. */
function TopCircles({ symbol }: { symbol: string | null }) {
  const { circles, isPending } = useCircles();
  const rows = useMemo(
    () =>
      circles
        .filter((c) => !symbol || c.a === symbol || c.b === symbol)
        .sort((x, y) => y.matchedUsd - x.matchedUsd || y.people - x.people)
        .slice(0, 5),
    [circles, symbol],
  );
  return (
    <div className={box}>
      <b className="text-[13px] font-semibold">
        Top Circles{symbol ? ` with ${tokenLabel(symbol)}` : ""} · last 24 hours
      </b>
      {isPending ? (
        <p className="mt-2 text-t3">Loading Circles…</p>
      ) : rows.length === 0 ? (
        <p className="mt-2 text-t2">No Circles{symbol ? ` with ${tokenLabel(symbol)}` : ""} yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-cardbd/60">
          {rows.map((c, i) => (
            <li key={c.id}>
              <Link href={`/circles/${c.id}`} className="flex items-center justify-between gap-3 py-2 hover:text-act">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="w-4 shrink-0 text-t3 tabular-nums">{i + 1}</span>
                  <span className="truncate font-medium">
                    {tokenLabel(c.a)} ↔ {tokenLabel(c.b)}
                  </span>
                </span>
                <span className="shrink-0 text-right text-t2 tabular-nums">
                  {compactMoney(c.matchedUsd)} matched · {c.swaps} fills
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[11.5px] text-t3">From the SAMA indexer on Devnet. Test agents may be part of this volume.</p>
    </div>
  );
}

/** Price, 24 hour change, a 30 day line and the pairs people swap this token in. */
function PriceLookup({ symbol }: { symbol: string }) {
  const { bySymbol } = useAssets();
  const asset = bySymbol[symbol];
  const chart = useFetchChart([symbol], "30");
  const { circles } = useCircles();
  const series = chart.data?.series[symbol] ?? [];
  const closes = series.map((p) => p[1]);
  const first = closes[0],
    last = closes[closes.length - 1];
  const month = first && last ? (last / first - 1) * 100 : null;
  const pairs = useMemo(
    () =>
      circles
        .filter((c) => c.a === symbol || c.b === symbol)
        .sort((x, y) => y.matchedUsd - x.matchedUsd)
        .slice(0, 3),
    [circles, symbol],
  );
  if (!asset) return <div className={box}>That token is not in the SAMA list.</div>;
  const day = asset.change24h;
  return (
    <div className={box}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <b className="text-[14px] font-semibold">{tokenLabel(symbol)}</b>
          <span className="ml-2 text-t3">{asset.name}</span>
        </div>
        <div className="text-right tabular-nums">
          <div className="text-[15px] font-semibold">{asset.price > 0 ? price(asset.price) : "No price"}</div>
          {Number.isFinite(day) && (
            <div className={cx("text-xs", signClass(day) === "pos" ? "text-pos" : signClass(day) === "neg" ? "text-neg" : "text-t2")}>
              {day > 0 ? "+" : ""}
              {pct(day)} today
            </div>
          )}
        </div>
      </div>
      <div className="mt-3">
        {chart.isPending ? (
          <p className="h-16 text-t3">Loading chart…</p>
        ) : closes.length < 2 ? (
          <p className="text-t3">No price history yet.</p>
        ) : (
          <>
            <Spark data={closes} up={(last ?? 0) >= (first ?? 0)} className="h-16 w-full" />
            <div className="mt-1 flex justify-between text-[11.5px] text-t3 tabular-nums">
              <span>30 days · low {price(Math.min(...closes))} · high {price(Math.max(...closes))}</span>
              {month != null && (
                <span className={month >= 0 ? "text-pos" : "text-neg"}>
                  {month > 0 ? "+" : ""}
                  {pct(month)}
                </span>
              )}
            </div>
          </>
        )}
      </div>
      <div className="mt-3 border-t border-cardbd/60 pt-2.5">
        <b className="text-xs font-semibold text-t2">Pairs</b>
        <ul className="mt-1.5 flex flex-col gap-1">
          {pairs.map((c) => (
            <li key={c.id}>
              <Link href={`/circles/${c.id}`} className="flex justify-between gap-3 hover:text-act">
                <span className="font-medium">
                  {tokenLabel(c.a)} ↔ {tokenLabel(c.b)}
                </span>
                <span className="text-t2 tabular-nums">{compactMoney(c.matchedUsd)} matched</span>
              </Link>
            </li>
          ))}
          {symbol !== "USDC" && (
            <li>
              <Link
                href={`/swap?${new URLSearchParams({ from: "USDC", to: symbol })}`}
                className={cx(link, "flex justify-between gap-3")}
              >
                <span>
                  Swap USDC ↔ {tokenLabel(symbol)}
                </span>
                <span aria-hidden="true">›</span>
              </Link>
            </li>
          )}
        </ul>
      </div>
      <p className="mt-2 text-[11.5px] text-t3">Prices: CoinGecko via SAMA. Not a forecast.</p>
    </div>
  );
}

const STEPS = ["Strong sell", "Sell", "Hold", "Buy", "Strong buy"] as const;
const ZONE = ["text-neg", "text-neg/60", "text-t3", "text-pos/60", "text-pos"] as const;
const label = (v: number) => STEPS[v >= 4.5 ? 4 : v >= 3.5 ? 3 : v >= 2.5 ? 2 : v >= 1.5 ? 1 : 0];

/** A speedometer: five zones from strong sell to strong buy and a needle on where the price indicators vote. */
function Dial({ value }: { value: number }) {
  const cx0 = 100,
    cy0 = 92,
    r = 74;
  const at = (v: number, rad = r) => {
    const a = Math.PI * (1 - (v - 0.5) / 5);
    return [cx0 + rad * Math.cos(a), cy0 - rad * Math.sin(a)] as const;
  };
  const [nx, ny] = at(value, r - 10);
  return (
    <svg viewBox="0 0 200 108" className="mx-auto block w-full max-w-[260px]" role="img" aria-label={`Indicator ${label(value)}`}>
      {ZONE.map((z, i) => {
        const [x1, y1] = at(i + 1 - 0.46);
        const [x2, y2] = at(i + 1 + 0.46);
        return (
          <path
            key={z}
            d={`M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={12}
            strokeLinecap="round"
            className={z}
          />
        );
      })}
      <line x1={cx0} y1={cy0} x2={nx} y2={ny} stroke="currentColor" strokeWidth={3} strokeLinecap="round" className="text-t1" />
      <circle cx={cx0} cy={cy0} r={6} fill="currentColor" className="text-t1" />
    </svg>
  );
}

/** What the usual price indicators say today (averages, momentum, trend, RSI). It describes the past, not the future. */
function Gauge({ symbol }: { symbol: string }) {
  const chart = useFetchChart([symbol], "365");
  const t = useMemo(() => {
    const v = chart.data?.series?.[symbol];
    return v && v.length >= 50 ? technical(symbol, v.map(([, p]) => p)) : null;
  }, [chart.data, symbol]);
  const rating = t ? technicalRating(t) : null;
  return (
    <div className={box}>
      <b className="text-[14px] font-semibold">{tokenLabel(symbol)} · indicators</b>
      {chart.isPending ? (
        <p className="mt-3 text-t3">Reading the price history…</p>
      ) : !t || !rating ? (
        <p className="mt-3 text-t3">Not enough price history yet to read the indicators.</p>
      ) : (
        <>
          <div className="mt-2">
            <Dial value={rating.value} />
            <div className="-mt-1 text-center">
              <b className={cx("text-[16px] font-semibold", ZONE[Math.round(rating.value) - 1])}>{label(rating.value)}</b>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-5 gap-1 text-center text-[10.5px] text-t3">
            {STEPS.map((s, i) => (
              <span key={s}>
                <b className="block text-[13px] font-semibold text-t1 tabular-nums">{rating.counts[i]}</b>
                {s}
              </span>
            ))}
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-cardbd/60 pt-3 tabular-nums">
            {(
              [
                ["RSI (14)", t.rsi14 != null ? t.rsi14.toFixed(0) : "–", ""],
                ["Trend", t.trend, ""],
                ["Vs 50-day avg", t.vsSma50Pct != null ? `${t.vsSma50Pct > 0 ? "+" : ""}${pct(t.vsSma50Pct)}` : "–", t.vsSma50Pct],
                ["30-day move", t.mom30Pct != null ? `${t.mom30Pct > 0 ? "+" : ""}${pct(t.mom30Pct)}` : "–", t.mom30Pct],
              ] as const
            ).map(([k, v, n]) => (
              <div key={k} className="rounded-xl bg-field/60 px-3 py-2">
                <dt className="text-[11px] text-t3">{k}</dt>
                <dd
                  className={cx(
                    "mt-0.5 text-[14px] font-semibold capitalize",
                    typeof n === "number" && (n > 0 ? "text-pos" : n < 0 ? "text-neg" : ""),
                  )}
                >
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <p className="mt-2 text-[11.5px] text-t3">
        {rating ? `${rating.indicators} indicators vote. ` : ""}Computed from past prices. Not advice and not a forecast.
      </p>
    </div>
  );
}

/** The latest articles CoinGecko has for the token, or crypto market news when no token is named. */
function News({ symbol }: { symbol: string | null }) {
  const q = useFetchNews(symbol ?? "SOL");
  const now = Math.max(Date.now(), q.dataUpdatedAt);
  const items = recentNews(q.data?.items ?? [], now).slice(0, 5);
  return (
    <div className={box}>
      <b className="text-[14px] font-semibold">{symbol ? `${tokenLabel(symbol)} news` : "Crypto market news"}</b>
      {q.isPending ? (
        <p className="mt-2 text-t3">Loading news…</p>
      ) : q.isError ? (
        <p className="mt-2 text-t3">Could not load the news right now.</p>
      ) : items.length === 0 ? (
        <p className="mt-2 text-t3">No articles in the past 7 days.</p>
      ) : (
        <ul className="mt-2 flex flex-col divide-y divide-cardbd/60">
          {items.map((n) => (
            <li key={n.url}>
              <a href={n.url} target="_blank" rel="noopener noreferrer" className="block py-2 hover:text-act">
                <span className="line-clamp-2 font-medium">{n.title}</span>
                <small className="mt-0.5 block text-[11.5px] text-t3">
                  {n.source || new URL(n.url).hostname} · {relativeTime(Date.parse(n.posted_at), now)}
                </small>
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[11.5px] text-t3">News: CoinGecko. Headlines only, not advice.</p>
    </div>
  );
}

export function AssistantCardView({ card }: { card: AssistantCard }) {
  switch (card.kind) {
    case "circles":
      return <TopCircles symbol={card.symbol} />;
    case "news":
      return <News symbol={card.symbol} />;
    case "gauge":
      return <Gauge symbol={card.symbol} />;
    case "price":
      return <PriceLookup symbol={card.symbol} />;
  }
}
