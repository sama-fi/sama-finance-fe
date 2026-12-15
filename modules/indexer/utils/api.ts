import { onGet, onPost } from "@/services/api";
import type {
  IdxActivity,
  IdxAddress,
  IdxCircle,
  IdxCircleDetail,
  IdxCircleFee,
  IdxChart,
  IdxCoin,
  IdxNews,
  IdxOhlc,
  IdxPage,
  IdxPricebook,
  IdxSol,
  IdxRound,
  IdxRoundDetail,
  IdxStats,
  IdxTx,
  IdxTxDetail,
  IdxVolume,
} from "../types/indexer";

const o = (signal?: AbortSignal, params?: Record<string, string | number | undefined>) => ({
  signal,
  params,
});

export const getStats = (signal?: AbortSignal) => onGet<IdxStats>("/idx/stats", o(signal));
export const getTxs = (limit: number, offset: number, signal?: AbortSignal) =>
  onGet<IdxPage<IdxTx>>("/idx/txs", o(signal, { limit, offset }));
export const getTx = (sig: string, signal?: AbortSignal) => onGet<IdxTxDetail>(`/idx/tx/${sig}`, o(signal));
export const getRounds = (limit: number, offset: number, signal?: AbortSignal) =>
  onGet<IdxPage<IdxRound>>("/idx/rounds", o(signal, { limit, offset }));
export const getRound = (n: number, signal?: AbortSignal) =>
  onGet<IdxRoundDetail>(`/idx/rounds/${n}`, o(signal));
export const getAddress = (addr: string, signal?: AbortSignal) =>
  onGet<IdxAddress>(`/idx/address/${addr}`, o(signal, { limit: 50 }));
export const getCircles = (signal?: AbortSignal) => onGet<IdxPage<IdxCircle>>("/idx/circles", o(signal));
export const getCircle = (id: string, signal?: AbortSignal) =>
  onGet<IdxCircleDetail>(`/idx/circles/${id}`, o(signal, { limit: 30 }));
export const getCircleFee = (signal?: AbortSignal) => onGet<IdxCircleFee>("/idx/circles/fee", o(signal));
/** Records a Circle after its fee payment is on chain; the indexer re-checks the payment itself. */
export const postCircle = (payload: { a: string; b: string; sig: string }) =>
  onPost<{ id: string; a: string; b: string; creator: IdxCircle["creator"] }>("/idx/circles", { payload });
export const ACTIVITY_LIMIT = 100;
export const getActivity = (address: string, signal?: AbortSignal) =>
  onGet<{ items: IdxActivity[] }>("/idx/activity", o(signal, { address, limit: ACTIVITY_LIMIT }));
export const getVolume = (hours: number, signal?: AbortSignal) =>
  onGet<IdxVolume>("/idx/volume", o(signal, { hours }));
export const getPricebook = (hours: number, signal?: AbortSignal) =>
  onGet<IdxPricebook>("/idx/pricebook", o(signal, { hours }));
export const getSol = (signal?: AbortSignal) => onGet<IdxSol>("/idx/sol", o(signal));
export const getChart = (symbols: string[], days: number, signal?: AbortSignal) =>
  onGet<IdxChart>("/idx/chart", o(signal, { symbols: symbols.join(","), days }));
export const getOhlc = (symbols: string[], days: number, signal?: AbortSignal) =>
  onGet<IdxOhlc>("/idx/ohlc", o(signal, { symbols: symbols.join(","), days }));
export const getCoin = (symbol: string, signal?: AbortSignal) =>
  onGet<IdxCoin | null>("/idx/coin", o(signal, { symbol }));
export const getNews = (symbol: string | null, signal?: AbortSignal, days?: 30) =>
  onGet<IdxNews>(
    "/idx/news",
    o(
      signal,
      symbol === null
        ? { scope: "market", limit: 10 }
        : { symbol, limit: 10, ...(days === 30 ? { days } : {}) },
    ),
  );
