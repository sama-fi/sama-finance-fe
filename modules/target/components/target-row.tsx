"use client";

import { useRef } from "react";
import { TokenLogo } from "@/components/token/token-logo";
import { money } from "@/lib/format";
import type { RebalancePlan } from "@/modules/portfolio/utils/plan";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { cx } from "@/utils/cx";

/** What this asset would do under the draft target, in a few words. */
function Change({ symbol, plan }: { symbol: string; plan: RebalancePlan | null }) {
  if (!plan) return null;
  const trade = plan.trades.find((t) => t.symbol === symbol);
  if (trade)
    return (
      <b className={cx("font-medium", trade.side === "sell" ? "text-neg" : "text-pos")}>
        {trade.side === "sell" ? "Sell" : "Buy"} {money(trade.usd)}
      </b>
    );
  if (symbol === "USDC") {
    const net = plan.trades.reduce((s, t) => s + (t.side === "buy" ? t.usd : -t.usd), 0);
    if (net >= 1) return <span className="text-t2">Pays {money(net)} for buys</span>;
    if (net <= -1) return <span className="text-t2">Gets {money(-net)} from sales</span>;
  }
  return <span className="text-t3">No change</span>;
}

const QUICK = [10, 25, 50];

/**
 * One asset as a card, like the amount boxes on Swap: the token on the left, one big percent on the right, and below
 * it where you are now and what the trade would be. Tap the card to type; quick values and Remove open under it.
 */
export function TargetRow({
  symbol,
  value,
  now,
  rest,
  plan,
  onChange,
  onRemove,
}: {
  symbol: string;
  value: number;
  now: number;
  rest: number;
  plan: RebalancePlan | null;
  onChange: (v: number) => void;
  onRemove?: () => void;
}) {
  const label = tokenLabel(symbol);
  const input = useRef<HTMLInputElement>(null);
  const chip =
    "h-7 rounded-lg bg-field px-2.5 text-[13px] font-medium text-t1 tabular-nums transition hover:bg-hov focus-visible:outline-2 focus-visible:outline-ac";
  return (
    <div
      onClick={(e) => !(e.target as HTMLElement).closest("button, input") && input.current?.focus()}
      className="group/card rounded-2xl border border-cardbd bg-s1 px-4 py-3 transition"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-field pr-3.5 pl-1">
          <TokenLogo symbol={symbol} size={30} />
          <b className="text-[15px] font-semibold">{label}</b>
        </span>
        <label className="flex min-w-0 flex-1 cursor-text items-baseline justify-end gap-1 rounded-xl bg-field px-3.5 py-2 text-[30px] leading-none font-semibold tracking-tight tabular-nums transition hover:bg-hov focus-within:bg-hov">
          <input
            ref={input}
            inputMode="numeric"
            value={value}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "")))}
            onKeyDown={(e) => {
              if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
              e.preventDefault();
              onChange(value + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 5 : 1));
            }}
            aria-label={`${label} target percent`}
            className="w-full min-w-0 bg-transparent text-right outline-none"
          />
          <span className="text-xl text-t3">%</span>
        </label>
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 text-[13px]">
        <span className="text-t3 tabular-nums">Now {now.toFixed(1)}%</span>
        <Change symbol={symbol} plan={plan} />
      </div>
      <div className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-200 group-hover/card:grid-rows-[1fr] group-focus-within/card:grid-rows-[1fr] motion-reduce:transition-none">
        <div className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 pt-2.5">
            {QUICK.map((q) => (
              <button key={q} type="button" className={chip} onClick={() => onChange(q)}>
                {q}%
              </button>
            ))}
            <button
              type="button"
              className={chip}
              onClick={() => onChange(rest)}
              title="Use whatever is left to reach 100%"
            >
              Rest
            </button>
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                className="ml-auto h-8 rounded-lg px-2 text-[13px] font-medium text-t2 transition hover:text-neg focus-visible:outline-2 focus-visible:outline-ac"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
