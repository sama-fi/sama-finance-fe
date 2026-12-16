import type { OrderExecution } from "../utils/execution";
export type Outcome = "full" | "partial" | "none" | "failed";
export type Phase = "find" | "match" | "settle" | "failed" | "done";

export type Trade = {
  side: "sell" | "buy";
  symbol: string;
  units: number;
  usd: number;
  circleName: string;
  circleId: string | null;
};

export type MatchSpec = (
  | {
      kind: "swap";
      from: string;
      to: string;
      amount: number;
      minReceive: number;
      rate: number;
      priceTo: number;
      circleName: string;
      circleId: string | null;
    }
  | {
      kind: "rebalance";
      trades: Trade[];
      total: number;
      minAfter: number;
      prices: Record<string, number>;
      expectedOrders: number;
      fullPlanOwner?: string;
    }
) & { submissionNotice?: string };

/** `pending`: an order that sits in the same round but is not yet known to be your ring partner. */
export type Landing = { units: number; at: number; wallet: string; angle: number; pending?: boolean };
export type Leg = Trade & { share: number; landings: Landing[]; orders: number; foundAt: number };

export type MatchRun = {
  id: string;
  spec: MatchSpec;
  outcome: Outcome;
  legs: Leg[];
  round: number;
  waitMinutes: number;
  startedAt: number;
  matchEnd: number;
  settleFor: number;
  failAt: number;
  end: number;
  /** How far the price moved when the guard trips, in percent. */
  move: number;
};

export type RunState = {
  delayed?: boolean;
  t: number;
  phase: Phase;
  /** Matched and total, in units of the token for a swap and in USD for a rebalance. */
  matched: number;
  total: number;
  /** Seconds left in the window, for the countdown. */
  secondsLeft: number;
  legs: Array<{ matched: number }>;
};

export type SwapResult = {
  kind: "swap";
  outcome: Outcome;
  executions: OrderExecution[];
  from: string;
  to: string;
  amount: number;
  matchedUnits: number;
  returnedUnits: number;
  /** Amount of `to` received. */
  received: number;
  matchedPct: number;
  minReceive: number;
  /** Units of `from` actually spent. */
  spent: number;
  fills: Landing[];
  circleName: string;
  circleId: string | null;
  headline: string;
};

export type RebalanceResult = {
  kind: "rebalance";
  outcome: Outcome;
  executions: OrderExecution[];
  matchedUsd: number;
  total: number;
  matchedPct: number;
  minAfter: number;
  legs: Leg[];
  headline: string;
  /** Per-symbol balance changes to apply (USDC included). */
  deltas: Record<string, number>;
};

export type Result = SwapResult | RebalanceResult;
