import Link from "next/link";
import { TokenStack } from "@/components/token/token-logo";
import { Card } from "@/components/ui/card";
import { KeyValue } from "@/components/ui/key-value";
import { compactMoney, money, tokenAmountPrecise } from "@/lib/format";
import { circleName } from "@/modules/circles/constants/circles";
import type { Circle } from "@/modules/circles/types/circles";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { matchShare } from "@/modules/assets/utils/trading-metrics";
import type { Stock } from "../types/market";

/** Volume, matching share and what the wallet holds. */
export function StockStats({ stock, held }: { stock: Stock; held: number }) {
  return (
    <Card>
      <h2 className="mb-1.5 text-lg font-semibold">Stats</h2>
      <KeyValue label="Fills in 24h">{stock.fills24h?.toLocaleString("en-US") ?? "–"}</KeyValue>
      {stock.submitted24h != null && (
        <KeyValue label="Submitted in 24h">{compactMoney(stock.submitted24h)}</KeyValue>
      )}
      <KeyValue label="Matched in SAMA">
        <span className="text-match">{stock.fills24h == null ? "–" : compactMoney(stock.matched24h)}</span>
      </KeyValue>
      {matchShare(stock) && <KeyValue label="Share matched">{matchShare(stock)}</KeyValue>}
      <KeyValue label="Reference price">CoinGecko</KeyValue>
      <KeyValue label="Your balance">
        {held ? `${tokenAmountPrecise(held, stock.symbol)} ${tokenLabel(stock.symbol)}` : "None"}
      </KeyValue>
      {held > 0 && <KeyValue label="Value">{money(held * stock.price)}</KeyValue>}
    </Card>
  );
}

/** The Circles this stock trades in, with their volume. */
export function StockCircles({ symbol, circles }: { symbol: string; circles: Circle[] }) {
  return (
    <Card>
      <h2 className="mb-1.5 text-lg font-semibold">Circles with {tokenLabel(symbol)}</h2>
      {circles.length ? (
        circles.map((c) => (
          <Link
            key={c.id}
            href={`/circles/${c.id}`}
            className="flex items-center gap-3 rounded-xl py-2.5 transition hover:bg-hov"
          >
            <TokenStack symbols={[c.a, c.b]} size={24} overlap="-ml-2" />
            <span className="flex flex-1 flex-col leading-tight">
              <b className="text-sm font-semibold">{circleName(c)}</b>
              <small className="text-xs text-t3">{c.swaps} swaps today</small>
            </span>
            <span className="text-sm text-match tabular-nums">{compactMoney(c.matchedUsd)}</span>
          </Link>
        ))
      ) : (
        <p className="text-sm text-t3">No Circle yet. Swaps fill on Jupiter.</p>
      )}
    </Card>
  );
}
