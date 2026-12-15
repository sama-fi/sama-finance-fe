/** circle = matched two ways, ring = matched across three stocks, jupiter = no match, routed out. */
export type TxKind = "circle" | "ring" | "jupiter";
export type TxFilter = "all" | TxKind | "failed";

/** One wallet's leg of a settled ring, as the indexer reports it. */
export type Tx = {
  /** `<settle signature>-<leg>`: unique per leg. */
  id: string;
  /** Base58 signature of the settle transaction on Solana. */
  sig: string;
  ts: number;
  circleId: string | null;
  kind: TxKind;
  /** Symbol sold and symbol received. */
  a: string;
  b: string;
  /** Third symbol of a ring. */
  third: string | null;
  qty: number;
  usd: number;
  out: number;
  feeUsd: number;
  wallet: string;
  counterparties: string[];
  failed: boolean;
  round: number | null;
  slot: number;
  /** A SAMA test bot placed it. */
  bot: boolean;
};

export type Round = {
  n: number;
  ts: number;
  slot: number;
  signature: string;
  txCount: number;
  rings: number;
  volumeUsd: number;
  circleIds: string[];
  /** Seconds from the round closing to its last ring settling. */
  duration: number;
};

export type SearchHit = {
  type: "Round" | "Transaction" | "Token" | "Circle" | "Wallet";
  title: string;
  detail: string;
  href: string;
  symbols?: string[];
  mono?: boolean;
};
