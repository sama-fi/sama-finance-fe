import { onGet } from "@/services/api";
import type { Pair } from "@/modules/overview/utils/rebalance-effect";

export type WalletFlows = {
  address: string;
  count: number;
  volume_usd: number;
  first_ts: number | null;
  last_ts: number | null;
  skipped: number;
  pairs: Pair[];
};

/** Everything a wallet has swapped, summed per pair of assets by the indexer. */
export const getWalletFlows = (address: string, signal?: AbortSignal) =>
  onGet<WalletFlows>("/idx/wallet-effect", { signal, params: { address } }).then((r) => r.data);
