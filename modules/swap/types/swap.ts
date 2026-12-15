export type Asset = {
  /** Ticker without the on-chain suffix, e.g. "NVDA". */
  symbol: string;
  name: string;
  /** USD reference price. */
  price: number;
  change24h: number;
  volume24h: number;
  submitted24h?: number;
  fills24h?: number;
  matched24h: number;
};

/** How much matching a pair sees. "none" means no Circle exists for it yet. */
export type PairStatus = "busy" | "steady" | "quiet" | "none";

export type PairStats = {
  status: PairStatus;
  people: number;
  agents: number;
  matched24h: number;
  swapsMatched: number;
  avgSavedPct: number;
  waitSeconds: number;
};

export type SwapMode = "in" | "out";

export type SwapInput = {
  from: string;
  to: string;
  /** What the user typed, in the field that `mode` points at. */
  amount: string;
  mode: SwapMode;
  slippagePct: number;
};

export type Quote = {
  from: string;
  to: string;
  /** Amount sold. */
  sell: number;
  /** Amount received (estimate). */
  receive: number;
  /** Lowest amount the program will accept, after slippage. */
  minReceive: number;
  usd: number;
  /** Price of one `from` in `to`. */
  rate: number;
  /** User-facing reason the swap cannot be signed, or empty. */
  error: string;
};
