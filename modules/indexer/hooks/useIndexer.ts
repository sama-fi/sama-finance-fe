import { useQuery } from "@tanstack/react-query";
import * as api from "../utils/api";
import { address as solanaAddress } from "@solana/kit";
import { rpc } from "@/modules/order/utils/build";

export const IDX_QUERY_KEY = {
  STATS: "idx-stats",
  TXS: "idx-txs",
  TX: "idx-tx",
  ROUNDS: "idx-rounds",
  ROUND: "idx-round",
  ADDRESS: "idx-address",
  CIRCLES: "idx-circles",
  CIRCLE: "idx-circle",
  ACTIVITY: "idx-activity",
  VOLUME: "idx-volume",
  PRICEBOOK: "idx-pricebook",
  SOL: "idx-sol",
  CHART: "idx-chart",
  COIN: "idx-coin",
  NEWS: "idx-news",
} as const;
const LIVE = 10_000;

export const useFetchStats = () =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.STATS],
    queryFn: ({ signal }) => api.getStats(signal),
    select: (r) => r.data,
    refetchInterval: LIVE,
  });
export const useFetchTxs = (page: number, size = 25) =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.TXS, page, size],
    queryFn: ({ signal }) => api.getTxs(size, page * size, signal),
    select: (r) => r.data,
    refetchInterval: LIVE,
  });
export const useFetchTx = (sig: string) =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.TX, sig],
    queryFn: ({ signal }) => api.getTx(sig, signal),
    select: (r) => r.data,
    retry: false,
  });
export const useFetchRounds = (page: number, size = 25) =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.ROUNDS, page, size],
    queryFn: ({ signal }) => api.getRounds(size, page * size, signal),
    select: (r) => r.data,
    refetchInterval: LIVE,
  });
export const useFetchRound = (n: number) =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.ROUND, n],
    queryFn: ({ signal }) => api.getRound(n, signal),
    select: (r) => r.data,
    retry: false,
  });
export const useFetchAddress = (addr: string) =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.ADDRESS, addr],
    queryFn: ({ signal }) => api.getAddress(addr, signal),
    select: (r) => r.data,
    refetchInterval: LIVE,
  });
export const useFetchCircles = () =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.CIRCLES],
    queryFn: ({ signal }) => api.getCircles(signal),
    select: (r) => r.data,
    refetchInterval: 30_000,
  });
export const useFetchCircleFee = () =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.CIRCLES, "fee"],
    queryFn: ({ signal }) => api.getCircleFee(signal),
    select: (r) => r.data,
    staleTime: 300_000,
    retry: false,
  });
export const useFetchCircle = (id: string) =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.CIRCLE, id],
    queryFn: ({ signal }) => api.getCircle(id, signal),
    select: (r) => r.data,
    retry: false,
    refetchInterval: LIVE,
  });
export const useFetchActivity = (address: string | null | undefined) =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.ACTIVITY, address],
    queryFn: ({ signal }) => api.getActivity(address!, signal),
    select: (r) => r.data.items,
    enabled: !!address,
    refetchInterval: LIVE,
  });
/** The wallet's latest transactions straight from the chain, failed ones included. */
export const useFetchChainTxs = (address: string | null | undefined) =>
  useQuery({
    queryKey: ["chain-txs", address],
    queryFn: async () => {
      const rows = await rpc
        .getSignaturesForAddress(solanaAddress(address!), { limit: 40, commitment: "confirmed" })
        .send();
      return rows.map((r) => ({
        sig: String(r.signature),
        ts: (r.blockTime != null ? Number(r.blockTime) : Math.floor(Date.now() / 1000)) * 1000,
        err: r.err,
        confirmed: r.confirmationStatus !== "processed",
      }));
    },
    enabled: !!address,
    refetchInterval: 30_000,
  });
const METEORA_DAMM_V2 = "cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG";

/** Net change of each token the wallet held in a transaction that went through a Meteora pool. */
export type PoolSwap = { deltas: Record<string, number> };
const poolSwaps = new Map<string, PoolSwap | null>();

async function readPoolSwap(sig: string, owner: string): Promise<PoolSwap | null> {
  const tx = await rpc
    .getTransaction(sig as never, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" })
    .send();
  if (!tx?.meta || tx.meta.err) return null;
  if (!(tx.meta.logMessages ?? []).some((l) => l.startsWith(`Program ${METEORA_DAMM_V2} invoke`))) return null;
  const deltas: Record<string, number> = {};
  const add = (list: typeof tx.meta.preTokenBalances, sign: 1 | -1) => {
    for (const b of list ?? []) {
      if (b.owner !== owner) continue;
      const amount = Number(b.uiTokenAmount.uiAmountString ?? 0);
      deltas[b.mint] = (deltas[b.mint] ?? 0) + sign * amount;
    }
  };
  add(tx.meta.postTokenBalances, 1);
  add(tx.meta.preTokenBalances, -1);
  return { deltas };
}

/** Which of the wallet's recent transactions were swaps through a Meteora pool, read once from the chain and remembered. */
export const useFetchPoolSwaps = (address: string | null | undefined, sigs: string[]) =>
  useQuery({
    queryKey: ["pool-swaps", address, sigs.join(",")],
    queryFn: async () => {
      await Promise.all(
        sigs
          .filter((s) => !poolSwaps.has(s))
          .map(async (s) => {
            try {
              poolSwaps.set(s, await readPoolSwap(s, address!));
            } catch {
              /* try again on the next refresh */
            }
          }),
      );
      return Object.fromEntries(sigs.flatMap((s) => (poolSwaps.get(s) ? [[s, poolSwaps.get(s)!]] : [])));
    },
    enabled: !!address && sigs.length > 0,
    staleTime: 60_000,
  });
export const useFetchVolume = (hours = 24) =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.VOLUME, hours],
    queryFn: ({ signal }) => api.getVolume(hours, signal),
    select: (r) => r.data,
    refetchInterval: 30_000,
  });
export const useFetchPricebook = (hours = 72) =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.PRICEBOOK, hours],
    queryFn: ({ signal }) => api.getPricebook(hours, signal),
    select: (r) => r.data.items,
    refetchInterval: 30_000,
  });
export const useFetchSol = () =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.SOL],
    queryFn: ({ signal }) => api.getSol(signal),
    select: (r) => r.data,
    refetchInterval: 30_000,
  });
export const useFetchChart = (symbols: string[], days: string) =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.CHART, [...symbols].sort().join(","), days],
    queryFn: ({ signal }) => api.getChart(symbols, Number(days), signal),
    select: (r) => r.data,
    enabled: symbols.length > 0,
    refetchInterval: 120_000,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
// The /ohlc route is newer than some indexers: once one answers 404, stop asking and let the charts use the price line.
let ohlcMissing = false;
export const useFetchOhlc = (symbols: string[], days: string) =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.CHART, "ohlc", [...symbols].sort().join(","), days],
    queryFn: ({ signal }) =>
      api.getOhlc(symbols, Number(days), signal).catch((e: unknown) => {
        if ((e as { status?: number })?.status === 404) ohlcMissing = true;
        throw e;
      }),
    select: (r) => r.data,
    enabled: symbols.length > 0 && !ohlcMissing,
    refetchInterval: 120_000,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
export const useFetchCoin = (symbol: string) =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.COIN, symbol],
    queryFn: ({ signal }) => api.getCoin(symbol, signal),
    select: (r) => r.data,
    staleTime: 120_000,
    refetchInterval: 300_000,
    refetchOnWindowFocus: true,
  });
export const useFetchNews = (symbol: string | null, enabled = true) =>
  useQuery({
    queryKey: [IDX_QUERY_KEY.NEWS, symbol],
    queryFn: ({ signal }) => api.getNews(symbol, signal),
    select: (r) => r.data,
    enabled,
    staleTime: 60_000,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });
