import { placeOrder, type PlaceDeps, type PlacedOrder } from "@/modules/order/utils/place";
import { SLIPPAGE } from "@/modules/portfolio/utils/rebalance-engine";
import type { RebalancePlan } from "@/modules/portfolio/utils/plan";
import { describeTxError } from "@/lib/tx-error";
import { validateSales } from "@/modules/order/utils/guards";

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
  validateSales(orders, deps.bySymbol, priceOf);
  const placed: PlacedOrder[] = [];
  for (const [i, o] of orders.entries()) {
    deps.onStatus?.(`Order ${i + 1} of ${orders.length}: ${o.from} → ${o.to}`);
    try {
      const pa = priceOf(o.from),
        pb = priceOf(o.to);
      if (!pa || !pb) throw new Error(`No price for ${!pa ? o.from : o.to}.`);
      const usd = o.usd;
      const order = await placeOrder(deps, {
        from: o.from,
        to: o.to,
        amount: usd / pa,
        minReceive: (usd / pb) * (1 - SLIPPAGE),
        usd,
        reference: { sell: pa, buy: pb },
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
  return { placed };
}
