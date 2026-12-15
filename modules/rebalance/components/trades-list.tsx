"use client";

import { TokenLogo } from "@/components/token/token-logo";
import { money, tokenAmountPrecise } from "@/lib/format";
import { FEE_RATE, tokenLabel } from "@/modules/swap/utils/quote";
import type { DriftRow, RebalancePlan } from "@/modules/portfolio/utils/plan";
import type { Target } from "@/modules/portfolio/types/portfolio";
import { cx } from "@/utils/cx";

const row = "flex items-center gap-3 border-t border-bd py-3 first:border-0";

type Props = {
  editing: boolean;
  disabled: boolean;
  rows: DriftRow[];
  plan: RebalancePlan;
  target: Target;
  sum: number;
  onToggleEdit: () => void;
  onStep: (symbol: string, delta: number) => void;
};

/** The trades to reach the target, or the target steppers while editing. */
export function TradesList({ editing, disabled, rows, plan, target, sum, onToggleEdit, onStep }: Props) {
  const heading = editing
    ? "Set your target"
    : plan.trades.length
      ? `${plan.trades.length} trade${plan.trades.length > 1 ? "s" : ""} to reach your target`
      : "Your target";
  return (
    <div className="rounded-[20px] border border-cardbd bg-s1 px-4.5 py-1">
      <div className="flex items-center justify-between pt-3 pb-1 text-[13px] text-t2">
        <span>{heading}</span>
        <button
          type="button"
          className="font-medium text-t1 hover:text-act disabled:opacity-50"
          disabled={disabled}
          onClick={onToggleEdit}
        >
          {editing ? "Done" : "Edit target"}
        </button>
      </div>

      {editing ? (
        <>
          {rows.map((r) => {
            const v = Number(target[r.symbol]) || 0;
            return (
              <div key={r.symbol} className={row}>
                <TokenLogo symbol={r.symbol} size={34} />
                <span className="flex flex-1 flex-col">
                  <b className="text-[15px]">{tokenLabel(r.symbol)}</b>
                  <span className="text-[12.5px] text-t2">Now {r.current.toFixed(0)}%</span>
                </span>
                <span className="flex items-center gap-1">
                  <Stepper
                    label={`Lower ${tokenLabel(r.symbol)} target`}
                    disabled={v <= 0}
                    onClick={() => onStep(r.symbol, -5)}
                  >
                    −
                  </Stepper>
                  <span className="w-11.5 text-center font-semibold tabular-nums">{v}%</span>
                  <Stepper
                    label={`Raise ${tokenLabel(r.symbol)} target`}
                    disabled={v >= 100}
                    onClick={() => onStep(r.symbol, 5)}
                  >
                    +
                  </Stepper>
                </span>
              </div>
            );
          })}
          <div className="flex justify-between border-t border-bd pt-2.5 pb-3 text-[13px] text-t2">
            <span>Targets add up to</span>
            <b className={cx(sum === 100 ? "text-t1" : "text-warn")}>{sum}%</b>
          </div>
        </>
      ) : plan.trades.length ? (
        plan.trades.map((t) => {
          const sell = t.side === "sell";
          const r = rows.find((x) => x.symbol === t.symbol)!;
          return (
            <div key={t.symbol} className={row}>
              <TokenLogo symbol={t.symbol} size={34} />
              <span className="flex flex-1 flex-col">
                <span className={cx("text-[15px]", sell ? "text-t2" : "text-pos")}>
                  {sell ? "Sell" : "Buy"}{" "}
                  <b className={cx("font-semibold", sell && "text-t1")}>
                    {tokenAmountPrecise(sell ? t.units : t.units * (1 - FEE_RATE), t.symbol)}{" "}
                    {tokenLabel(t.symbol)}
                  </b>
                </span>
                <span className="text-[12.5px] text-t2">
                  {r.current.toFixed(0)}% → {r.target}%
                </span>
              </span>
              <span className="font-semibold whitespace-nowrap tabular-nums">{money(t.usd)}</span>
            </div>
          );
        })
      ) : (
        <p className="py-4.5 text-center text-sm text-t2">You&apos;re on target. Nothing to trade.</p>
      )}
    </div>
  );
}

function Stepper({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="size-7.5 rounded-[9px] bg-s2 text-[17px] leading-none transition hover:bg-[color-mix(in_srgb,var(--s2)_85%,var(--t1))] active:scale-95 disabled:cursor-default disabled:opacity-40"
    >
      {children}
    </button>
  );
}
