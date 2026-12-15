import type { Quote } from "@/modules/swap/types/swap";
import { placeOrder, type PlaceDeps, type PlacedOrder } from "@/modules/order/utils/place";

/** Places the swap as one real order on the SAMA program (approve + place_order, one signature). */
export const submitOrder = (quote: Quote, deps: PlaceDeps): Promise<PlacedOrder> =>
  placeOrder(deps, {
    from: quote.from,
    to: quote.to,
    amount: quote.sell,
    minReceive: quote.minReceive,
    usd: quote.usd,
    reference: { sell: quote.usd / quote.sell, buy: quote.usd / quote.receive },
  });
