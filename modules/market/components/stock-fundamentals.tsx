"use client";

import { Skeleton, SkeletonLines } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { KeyValue } from "@/components/ui/key-value";
import { money, price } from "@/lib/format";
import { useFetchCoin } from "@/modules/indexer/hooks/useIndexer";
import { cx } from "@/utils/cx";

const compact = (v: number | null) =>
  v == null
    ? "n/a"
    : "$" + new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(v);
const units = (v: number | null) =>
  v == null
    ? "n/a"
    : new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(v);
const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
const change = (v: number | null) =>
  v == null ? (
    <span className="text-t3">n/a</span>
  ) : (
    <span className={cx("tabular-nums", v >= 0 ? "text-pos" : "text-neg")}>
      {v >= 0 ? "+" : ""}
      {v.toFixed(2)}%
    </span>
  );

/** Market data of the tokenized stock itself from CoinGecko: size, supply, range and performance. Not a company's financial statements. */
export function StockFundamentals({ symbol }: { symbol: string }) {
  const q = useFetchCoin(symbol);
  const c = q.data;
  if (q.isPending)
    return (
      <Card>
        <Skeleton className="h-6 w-36" />
        <SkeletonLines lines={5} className="mt-4" />
      </Card>
    );
  if (!c)
    return (
      <Card>
        <p className="text-sm text-t2">CoinGecko market data is currently unavailable for {symbol}.</p>
      </Card>
    );
  return (
    <Card>
      <h2 className="mb-1 text-lg font-semibold">Fundamentals</h2>
      {q.isError && (
        <p role="status" className="mb-2 text-xs text-warn">
          Couldn’t refresh market data. Showing the last available figures.
        </p>
      )}
      {c.last_updated && Number.isFinite(Date.parse(c.last_updated)) && (
        <p className="mb-2 text-xs text-t3">
          Updated by CoinGecko{" "}
          <time dateTime={c.last_updated}>{new Date(c.last_updated).toLocaleString()}</time>
        </p>
      )}
      <p className="mb-3 text-[13px] text-t2">
        Market data of the {c.name} token from CoinGecko, counted across all chains it trades on
        {c.categories.length ? `, listed under ${c.categories.slice(0, 2).join(" and ")}` : ""}.
      </p>
      <div className="grid grid-cols-2 gap-x-8 max-[700px]:grid-cols-1">
        <div>
          <KeyValue label="Market cap">{compact(c.market_cap_usd)}</KeyValue>
          <KeyValue label="Fully diluted value">{compact(c.fdv_usd)}</KeyValue>
          <KeyValue label="24h volume (all markets)">{compact(c.volume_24h_usd)}</KeyValue>
          <KeyValue label="Circulating supply">{units(c.circulating_supply)}</KeyValue>
          <KeyValue label="Total supply">{units(c.total_supply)}</KeyValue>
        </div>
        <div>
          <KeyValue label="24h range">
            {c.low_24h != null && c.high_24h != null ? `${price(c.low_24h)} – ${price(c.high_24h)}` : "n/a"}
          </KeyValue>
          <KeyValue label={`All-time high${c.ath_date ? " · " + day(c.ath_date) : ""}`}>
            {c.ath_usd != null ? money(c.ath_usd) : "n/a"}
          </KeyValue>
          <KeyValue label={`All-time low${c.atl_date ? " · " + day(c.atl_date) : ""}`}>
            {c.atl_usd != null ? money(c.atl_usd) : "n/a"}
          </KeyValue>
          <KeyValue label="7 days">{change(c.change_7d_pct)}</KeyValue>
          <KeyValue label="30 days">{change(c.change_30d_pct)}</KeyValue>
          <KeyValue label="1 year">{change(c.change_1y_pct)}</KeyValue>
        </div>
      </div>
      {c.homepage && (
        <a
          href={c.homepage}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block text-sm text-act hover:underline"
        >
          {c.homepage.replace(/^https?:\/\//, "").replace(/\/$/, "")}
        </a>
      )}
    </Card>
  );
}
