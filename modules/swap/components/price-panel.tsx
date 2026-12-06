"use client";

import { Card } from "@/components/ui/card";
import { Caption } from "@/components/ui/list-row";
import { StatGrid, type Stat } from "@/components/ui/stat-grid";
import { clockTime, compactAmount, money, waitText } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import type { Asset, PairStats } from "@/modules/swap/types/swap";

type Props = { from: Asset; to: Asset; pair: PairStats; now: number };

/** Price of the pair, a range switch, the chart, and four headline figures for the pair's Circle. */
export function PricePanel({ from, to, pair, now }: Props) {
  const rate = from.price / to.price;
  const stats: Stat[] = [
    { label: "Matched 24h", value: money(pair.matched24h, 0) },
    { label: "Swaps matched", value: String(pair.swapsMatched) },
    { label: "Average saved", value: `${pair.avgSavedPct.toFixed(2)}%`, good: true },
    { label: "Typical wait", value: waitText(pair.waitSeconds) },
  ];

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Caption>Price</Caption>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <b className="text-[clamp(22px,2.4vw,27px)] font-semibold tracking-tight whitespace-nowrap tabular-nums">
              1 {tokenLabel(from.symbol)} = {compactAmount(rate)} {tokenLabel(to.symbol)}
            </b>
          </div>
        </div>
      </div>
      <p className="mt-3.5 mb-4 text-[13px] text-t3">Price history appears once the API serves it.</p>
      <StatGrid stats={stats} />
      <div className="mt-3.5 text-[11.5px] text-t3">
        Reference price from CoinGecko · {clockTime(now)}
      </div>
    </Card>
  );
}
