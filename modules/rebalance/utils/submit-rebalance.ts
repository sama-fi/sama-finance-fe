import { placeOrder, type PlaceDeps, type PlacedOrder } from "@/modules/order/utils/place";
import { ORDER_LIMIT_USD } from "@/modules/order/utils/limits";
import { SLIPPAGE } from "@/modules/portfolio/utils/rebalance-engine";
import type { RebalancePlan } from "@/modules/portfolio/utils/plan";
import { describeTxError } from "@/lib/tx-error";

/**
 * Turns the plan into real orders: each is one sealed order on the SAMA program. The orders come from the plan itself
 * (sells paired with buys, the rest through USDC), so what is signed is exactly what the review screen showed.
 * Orders are placed one after another, each with its own wallet signature.
 */
export async function submitRebalance(
  plan: RebalancePlan,
  deps: PlaceDeps,
  priceOf: (s: string) => number,
): Promise<{ placed: PlacedOrder[]; notice?: string }> {
  const orders = plan.orders;
  if (!orders.length) throw new Error("Nothing to trade: the mix is already at target.");
  const placed: PlacedOrder[] = [];
  let capped = 0;
  for (const [i, o] of orders.entries()) {
    deps.onStatus?.(`Order ${i + 1} of ${orders.length}: ${o.from} → ${o.to}`);
    try {
      const pa = priceOf(o.from),
        pb = priceOf(o.to);
      if (!pa || !pb) throw new Error(`No price for ${!pa ? o.from : o.to}.`);
      // One order above the program's cap can never settle, so trade up to the cap now; the rest is a later rebalance.
      const usd = Math.min(o.usd, ORDER_LIMIT_USD);
      if (usd < o.usd) capped++;
      const order = await placeOrder(deps, {
        from: o.from,
        to: o.to,
        amount: usd / pa,
        minReceive: (usd / pb) * (1 - SLIPPAGE),
        usd,
      });
      placed.push({ ...order, usd });
      if (order.matcherPending) {
        return {
          placed,
          notice: `Solana confirmed ${placed.length} of ${orders.length} orders. The last order’s matcher status is unknown.`,
        };
      }
    } catch (e) {
      if (!placed.length) throw e;
      return {
        placed,
        notice: `Solana confirmed ${placed.length} of ${orders.length} orders. Order ${i + 1} stopped. ${describeTxError(e)}`,
      };
    }
  }
  return {
    placed,
    notice: capped
      ? `${capped} order${capped > 1 ? "s were" : " was"} capped at $${ORDER_LIMIT_USD.toLocaleString("en-US")} each, the most one order can be. Rebalance again for the rest.`
      : undefined,
  };
}
