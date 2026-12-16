/** One line of the wallet history. Live mode maps these from `GET /v1/activity`. */
export type Activity =
  | {
      id: string;
      kind: "swap";
      ts: number;
      from: [symbol: string, amount: number];
      to: [symbol: string, amount: number];
      orderAmount?: number;
      sig: string;
      circleId: string | null;
      circleName: string | null;
      savedUsd: number | null;
      failed?: boolean;
      returned?: boolean;
      /** Set for a separate swap through a liquidity pool instead of a SAMA fill. */
      venue?: string;
    }
  | {
      id: string;
      kind: "rebalance";
      ts: number;
      trades: number;
      usd: number;
      matchedPct: number;
      savedUsd: number;
      failed?: boolean;
    }
  | { id: string; kind: "deposit"; ts: number; amount: number; address: string; symbol?: string }
  | { id: string; kind: "withdraw"; ts: number; amount: number; address: string; symbol?: string }
  /** A transaction the wallet signed or received, read from the chain with its real status. */
  | {
      id: string;
      kind: "tx";
      ts: number;
      sig: string;
      status: "success" | "failed" | "pending";
      /** Plain-language reason, only when it failed. */
      reason?: string;
    }
  /** Test tokens received from the devnet faucet. `sig` is the mint transaction. */
  | { id: string; kind: "faucet"; ts: number; amount: number; symbol: string; sig: string };

export type Balances = Record<string, number>;

/** Target share of each asset, in whole percents. */
export type Target = Record<string, number>;

/** Assets the target and the rebalance plan cover. */
export const TARGET_SYMBOLS = ["NVDAX", "TSLAX", "AAPLX", "MSFTX", "USDC"] as const;

export const DEFAULT_TARGET: Target = { NVDAX: 30, TSLAX: 15, AAPLX: 25, MSFTX: 20, USDC: 10 };
