import { money, pct } from "@/lib/format";
import { CASH, SLIPPAGE, projectedGap, type Order } from "@/modules/portfolio/utils/rebalance-engine";
import type { AdvisorInput } from "../utils/advisor";

type Props = {
  input: AdvisorInput;
  priceOf: (symbol: string) => number;
  disabled: boolean;
  onSign: (order: Order) => void;
};

export function OrderReview({ input, priceOf, disabled, onSign }: Props) {
  return (
    <section id="order-review" className="divide-y divide-cardbd border-t border-cardbd text-[13px]">
      {input.review === "hold" && <h3 className="px-4 py-2 text-xs font-semibold text-t2">Optional orders</h3>}
      {input.plan.orders.map((order) => {
        const { from, to, usd } = order;
        const give = usd / priceOf(from);
        const minimum = (usd / priceOf(to)) * (1 - SLIPPAGE);
        return (
          <details key={JSON.stringify([from, to, give, minimum])} className="group px-4 py-2.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium hover:text-act [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <span aria-hidden className="text-t3 transition-transform group-open:rotate-90">
                  ›
                </span>
                {from} → {to}
              </span>
              <span className="tabular-nums text-t2">{money(usd)}</span>
            </summary>
            {[from, to].map((symbol) => {
              const row = input.rows.find((r) => r.symbol === symbol);
              const asset = input.market?.assets[symbol];
              const growth = asset?.fund?.revenueGrowthPct;
              return (
                <div key={symbol} className="mt-2">
                  <b>
                    {symbol === from ? "Sell" : "Buy"} {symbol}
                  </b>
                  {row && (
                    <span className="ml-2 text-t2">
                      {row.current.toFixed(2)}% now · {row.target}% target
                    </span>
                  )}
                  {symbol !== CASH && (
                    <p className="text-xs text-t2">
                      {asset?.tech
                        ? `Trend ${asset.tech.trend} · RSI ${asset.tech.rsi14?.toFixed(1) ?? "—"}`
                        : "Trend unavailable"}
                      {" · "}
                      {growth == null
                        ? "Revenue growth unavailable"
                        : `Annual revenue growth ${pct(growth, 1)}`}
                    </p>
                  )}
                </div>
              );
            })}
            <p className="my-2 text-xs text-t2">
              Send ≈ {Number(give.toPrecision(7))} {from}. Minimum if filled ≈{" "}
              {Number(minimum.toPrecision(7))} {to}. Largest gap at this minimum ·{" "}
              {projectedGap(input.rows, [order], SLIPPAGE).toFixed(2)} pp.
            </p>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSign(order)}
              className="rounded-xl bg-s1 px-3 py-2 font-semibold hover:text-act disabled:opacity-50"
            >
              Sign {from} → {to} in wallet
            </button>
          </details>
        );
      })}
    </section>
  );
}
