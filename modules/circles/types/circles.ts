export type CircleStatus = "busy" | "steady" | "quiet";
export type CircleSort = "matched" | "people" | "saved" | "latest";
export type CircleTab = "all" | "yours";
export type CircleView = "list" | "cards";

/** An order waiting, sealed, in the current round. */
export type SealedOrder = { wallet: string; seconds: number };
/** One closed round of a Circle. */
export type ClosedMatch = {
  sig: string;
  comparison?: string;
  savedUsd?: number;
  id: string;
  title: string;
  detail: string;
  at: number;
};

/** A pair of tokens that people swap between, matched in rounds. Live mode reads these from `GET /v1/circles`. */
export type Circle = {
  /** Both symbols lowercased and sorted, e.g. "nflx-nvda". Used in URLs. */
  id: string;
  a: string;
  b: string;
  status: CircleStatus;
  people: number;
  agents: number;
  /** Matched in the last 24 hours, USD. */
  matchedUsd: number;
  swaps: number;
  /** Signed output advantage for fills with verified quotes only. */
  savedUsd: number | null;
  compared: number;
  estimatedFees: number | null;
  /** Minutes since the last match. */
  lastMinutes: number;
  /** People waiting for the next round. */
  waiting: number;
  /** The signed-in wallet created this Circle (paid the creation fee). */
  mine: boolean;
  /** Wallet that created it; null for Circles that opened by themselves from a first match. */
  creator: string | null;
  /** The wallet has an open order in it right now. */
  open: boolean;
  /** Three-token ring this Circle also joins, when there is one. */
  ring?: string[];
};
