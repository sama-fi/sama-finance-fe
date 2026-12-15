import { ORDER_LIMIT_USD } from "@/modules/order/utils/limits";
import type { Asset, Quote, SwapInput } from "@/modules/swap/types/swap";

/** SAMA takes no fee: the program charges none and the API's `protocol_bps` is 0. Kept as one constant so the quote math and every screen agree. */
export const FEE_RATE = 0;

/** Fee of SAMA's own Meteora DAMM v2 benchmark pools (`fee_bps` in public/data/pool-bench.json: 25 bps on each pool listed there). */
export const POOL_FEE_BPS = 25;

/** What the same swap would pay in pool fees on those pools: one hop against USDC, two hops (through USDC) stock to stock. */
export const poolFeePct = (from: string, to: string): number =>
  (POOL_FEE_BPS / 100) * (from === "USDC" || to === "USDC" ? 1 : 2);

/** Token label as shown to the user: stocks carry the "x" suffix, USDC does not. */
/** Labels the API supplied (`NVDAx`, `NVDAon`), keyed by symbol. Empty in mock mode, where the `x` suffix rule applies. */
const apiLabels = new Map<string, string>();
export const setTokenLabels = (entries: Array<[string, string]>): void => {
  for (const [symbol, label] of entries) apiLabels.set(symbol, label);
};
export const tokenLabel = (symbol: string): string =>
  apiLabels.get(symbol) ?? (symbol === "USDC" ? "USDC" : `${symbol}x`);

export type QuoteContext = {
  price: (symbol: string) => number;
  balance: (symbol: string) => number;
};

/** Estimates the receive amount and order minimum from the latest asset reference prices. */
export function buildQuote(input: SwapInput, ctx: QuoteContext): Quote {
  const { from, to, mode, slippagePct } = input;
  const amount = Number(input.amount);
  const typed = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const pa = ctx.price(from);
  const pb = ctx.price(to);
  const rate = pa > 0 && pb > 0 ? pa / pb : 0;
  let sell = 0;
  let receive = 0;

  if (from !== to && rate > 0) {
    if (mode === "out") {
      receive = typed;
      sell = typed / rate / (1 - FEE_RATE);
    } else {
      sell = typed;
      receive = typed * rate * (1 - FEE_RATE);
    }
  }

  const usd = sell * pa;
  let error = "";
  if (from === to) error = "Choose two different tokens";
  else if (rate <= 0) error = "Reference price unavailable";
  else if (!typed) error = "Enter an amount";
  else if (![sell, receive, usd].every(Number.isFinite)) error = "Amount is too large";
  else if (sell > ctx.balance(from) + 1e-9) error = `Not enough ${tokenLabel(from)}`;
  else if (usd > ORDER_LIMIT_USD) error = `Max $${ORDER_LIMIT_USD.toLocaleString("en-US")} per order`;

  const hasEstimate = Number.isFinite(usd) && Number.isFinite(receive);
  return {
    from,
    to,
    sell: hasEstimate ? sell : 0,
    receive: hasEstimate ? receive : 0,
    minReceive: hasEstimate ? receive * (1 - slippagePct / 100) : 0,
    usd: hasEstimate ? usd : 0,
    rate,
    error,
  };
}

export const priceOf =
  (assets: Record<string, Asset>) =>
  (symbol: string): number =>
    assets[symbol]?.price ?? 0;
