"use client";

import { Card } from "@/components/ui/card";
import { pct, price } from "@/lib/format";
import { cx } from "@/utils/cx";
import type { Stock } from "../types/market";

/** Price and the 24h change from CoinGecko. The history chart needs the API's `/v1/markets/{symbol}`, which is not served yet. */
export function StockChart({ stock }: { stock: Stock }) {
  const up = stock.change24h >= 0;
  return (
    <Card>
      <div className="text-4xl leading-none font-semibold tracking-tight tabular-nums">{price(stock.price)}</div>
      <div className={cx("mt-2 text-sm font-semibold tabular-nums", up ? "text-pos" : "text-neg")}>{pct(stock.change24h)} today</div>
      <p className="mt-4 text-[13px] text-t3">Price history appears once the API serves it.</p>
    </Card>
  );
}
