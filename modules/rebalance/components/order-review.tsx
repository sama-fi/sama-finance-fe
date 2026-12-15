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
    <section id="order-review" className="mt-3 divide-y divide-cardbd text-[13px]">
      <h3 className="pb-2 font-semibold">
        {input.review === "hold" ? "Optional orders" : "Review individual orders"}
      </h3>
      {input.plan.orders.map((order) => {
        const { from, to, usd } = order;
        const give = usd / priceOf(from);
        const minimum = (usd / priceOf(to)) * (1 - SLIPPAGE);
        return (
          <details key={JSON.stringify([from, to, give, minimum])} className="py-2">
            <summary className="cursor-pointer font-medium hover:text-act">
              Review {from} → {to} · {money(usd)}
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
