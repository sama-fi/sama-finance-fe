import type { Asset, PairStats, Quote, SwapInput } from "@/modules/swap/types/swap";

export const FEE_RATE = 0.001;
const MATCH_BAND: Record<PairStats["status"], [number, number]> = { busy: [0.6, 0.8], steady: [0.4, 0.6], quiet: [0.15, 0.35], none: [0, 0.2] };

/** Token label as shown to the user: stocks carry the "x" suffix, USDC does not. */
/** Labels the API supplied (`NVDAx`, `NVDAon`), keyed by symbol. Empty in mock mode, where the `x` suffix rule applies. */
const apiLabels = new Map<string, string>();
export const setTokenLabels = (entries: Array<[string, string]>): void => {
  for (const [symbol, label] of entries) apiLabels.set(symbol, label);
};
export const tokenLabel = (symbol: string): string => apiLabels.get(symbol) ?? (symbol === "USDC" ? "USDC" : `${symbol}x`);

export type QuoteContext = {
  price: (symbol: string) => number;
  balance: (symbol: string) => number;
  pair: PairStats;
};

/**
 * Pure quote math for the swap form. The same function serves fixtures now; with the API it is replaced by the
 * response of `POST /v1/quote`, which carries the CoinGecko reference price and the Jupiter comparison.
 */
export function buildQuote(input: SwapInput, ctx: QuoteContext): Quote {
  const { from, to, mode, slippagePct } = input;
  const typed = parseFloat(input.amount) || 0;
  const pa = ctx.price(from);
  const pb = ctx.price(to);

  let sell: number;
  let receive: number;
  if (from === to) {
    sell = mode === "out" ? 0 : typed;
    receive = 0;
  } else if (mode === "out") {
    receive = typed;
    sell = (typed * pb) / (1 - FEE_RATE) / pa;
  } else {
    sell = typed;
    receive = (typed * pa * (1 - FEE_RATE)) / pb;
  }

  const usd = sell * pa;
  const pair = ctx.pair;
  // Big orders fill less inside the pair: cap the likely matched share by the pair's 24h volume.
  const cap = usd > 0 ? Math.min(1, (pair.matched24h * 0.06) / usd) : 1;
  const [baseLo, baseHi] = MATCH_BAND[pair.status];
  const matchLowPct = Math.round(baseLo * cap * 20) * 5;
  const matchHighPct = Math.max(matchLowPct + 5, Math.round(baseHi * cap * 20) * 5);
  const matchMid = (matchLowPct + matchHighPct) / 200;
  const savedUsd = usd * matchMid * (pair.avgSavedPct / 100 + 0.0012);

  let error = "";
  if (from === to) error = "Choose two different tokens";
  else if (!(sell > 0)) error = "Enter an amount";
  else if (sell > ctx.balance(from) + 1e-9) error = `Not enough ${tokenLabel(from)}`;

  return {
    from,
    to,
    sell,
    receive,
    minReceive: receive * (1 - slippagePct / 100),
    usd,
    rate: pa / pb,
    feeUsd: usd * FEE_RATE,
    matchLowPct,
    matchHighPct,
    matchMid,
    savedUsd,
    error,
    pair,
  };
}

export const priceOf = (assets: Record<string, Asset>) => (symbol: string): number => assets[symbol]?.price ?? 0;
