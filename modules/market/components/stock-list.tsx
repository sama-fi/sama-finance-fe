"use client";

import Link from "next/link";
import { TokenLogo } from "@/components/token/token-logo";
import { compactMoney, price, pct } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { cx } from "@/utils/cx";
import type { MarketView, Stock } from "../types/market";
import { StockHistory } from "./stock-history";
import { matchShare } from "@/modules/assets/utils/trading-metrics";

function Matched({ stock }: { stock: Stock }) {
  if (stock.fills24h == null) return <span className="text-t3">–</span>;
  const share = matchShare(stock);
  return (
    <>
      <span className="text-match">{compactMoney(stock.matched24h)}</span>
      {share && (
        <span className="ml-1 text-t3" title="Share of submitted sell value in settled rounds">
          {share}
        </span>
      )}
    </>
  );
}

const COLS =
  "grid grid-cols-[28px_minmax(0,2fr)_110px_1fr_1fr_1fr_1.4fr] items-center gap-3 max-[1100px]:grid-cols-[28px_minmax(0,2fr)_90px_1fr_1fr_1.5fr] max-[760px]:grid-cols-[minmax(0,1fr)_82px_65px]";
const tone = (n: number) => (n >= 0 ? "text-pos" : "text-neg");

function Table({ stocks }: { stocks: Stock[] }) {
  const hasOrders = stocks.some((s) => s.submitted24h != null);
  return (
    <div role="table" aria-label="Stocks">
      <div role="row" className={cx(COLS, "px-3 pb-2 text-xs font-medium text-t3")}>
        <span className="max-[760px]:hidden">#</span>
        <span>Stock</span>
        <span className="max-[760px]:hidden">Last 7 days</span>
        <span className="text-right">Price</span>
        <span className="text-right">24h</span>
        <span className="text-right max-[1100px]:hidden">{hasOrders ? "Orders 24h" : "Fills 24h"}</span>
        <span className="text-right max-[760px]:hidden">Matched in SAMA</span>
      </div>
      <StockHistory stocks={stocks}>
        {(s, i, history) => (
          <Link
            key={s.symbol}
            role="row"
            href={`/markets/${s.symbol}`}
            className={cx(
              COLS,
              "rounded-xl border-t border-bd px-3 py-2.5 text-sm tabular-nums transition first:border-0 hover:bg-hov",
            )}
          >
            <span className="text-t3 max-[760px]:hidden">{i + 1}</span>
            <span className="flex min-w-0 items-center gap-3 max-[420px]:gap-1.5">
              <TokenLogo symbol={s.symbol} size={32} />
              <span className="flex min-w-0 flex-col leading-tight">
                <b className="truncate font-semibold">{s.name}</b>
                <small className="text-xs text-t3">{tokenLabel(s.symbol)}</small>
                <small className="hidden text-xs max-[760px]:block">
                  <Matched stock={s} /> matched
                </small>
              </span>
            </span>
            <span className="grid h-7 w-full max-w-24 place-items-center max-[760px]:hidden">{history}</span>
            <span className="text-right">{price(s.price)}</span>
            <span className={cx("text-right", tone(s.change24h))}>{pct(s.change24h)}</span>
            <span className="text-right max-[1100px]:hidden">
              {hasOrders
                ? s.submitted24h != null
                  ? compactMoney(s.submitted24h)
                  : "–"
                : (s.fills24h?.toLocaleString("en-US") ?? "–")}
            </span>
            <span className="text-right max-[760px]:hidden">
              <Matched stock={s} />
            </span>
          </Link>
        )}
      </StockHistory>
    </div>
  );
}

function Cards({ stocks }: { stocks: Stock[] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
      <StockHistory stocks={stocks}>
        {(s, _i, history) => (
          <Link
            key={s.symbol}
            href={`/markets/${s.symbol}`}
            className="flex flex-col gap-2 rounded-2xl border border-cardbd bg-s1 p-4 transition hover:bg-s2"
          >
            <span className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2.5">
                <TokenLogo symbol={s.symbol} size={36} />
                <span className="flex flex-col leading-tight">
                  <b className="font-semibold">{tokenLabel(s.symbol)}</b>
                  <small className="text-xs text-t3">{s.name}</small>
                </span>
              </span>
              <span className={cx("text-sm font-semibold tabular-nums", tone(s.change24h))}>
                {pct(s.change24h)}
              </span>
            </span>
            <span className="grid h-9 w-full place-items-center">{history}</span>
            <span className="flex items-baseline justify-between text-sm tabular-nums">
              <b className="text-base font-semibold">{price(s.price)}</b>
              <span className="text-xs text-t3">
                <Matched stock={s} /> matched
              </span>
            </span>
          </Link>
        )}
      </StockHistory>
    </div>
  );
}

/** The stocks as a table or as cards. */
export function StockList({ stocks, view }: { stocks: Stock[]; view: MarketView }) {
  return view === "cards" ? (
    <Cards stocks={stocks} />
  ) : (
    <div className="rounded-[20px] border border-cardbd bg-s1 px-3 py-2">
      <Table stocks={stocks} />
    </div>
  );
}
