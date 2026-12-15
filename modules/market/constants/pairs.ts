import type { PairStats } from "@/modules/swap/types/swap";

export const pairKey = (a: string, b: string): string => [a, b].sort().join("|");

/** Matching statistics need the indexer. Until it serves them a pair reports "none" and zeros, never invented activity. */
export const NO_PAIR_STATS: PairStats = {
  status: "none",
  people: 0,
  agents: 0,
  matched24h: 0,
  swapsMatched: 0,
  avgSavedPct: 0,
  waitSeconds: 0,
};

export const noPairStats = (_a: string, _b: string): PairStats => NO_PAIR_STATS;

export type RecentMatch = { id: string; kind: "match" | "ring"; title: string; detail: string; at: number };

export type OpeningCircle = {
  id: string;
  symbols: string[];
  ring: boolean;
  waiting: number;
  secondsLeft: number;
};
