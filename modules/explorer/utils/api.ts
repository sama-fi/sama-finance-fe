import { onGet } from "@/services/api";
import type { Round, Tx } from "../types/explorer";

type RawFill = {
  id: string;
  sig: string;
  ts: number;
  slot: number;
  round: number;
  circle: string;
  kind: "circle" | "ring";
  a: string;
  b: string;
  third: string | null;
  qty: number;
  out: number;
  usd: number;
  wallet: string;
  bot: boolean;
  counterparties: string[];
  failed: boolean;
};
type RawRound = {
  n: number;
  ts: number;
  slot: number;
  signature: string;
  txCount: number;
  rings: number;
  volumeUsd: number;
  circleIds: string[];
  duration: number;
};
export type FillQuery = {
  limit?: number;
  offset?: number;
  sig?: string;
  round?: number;
  address?: string;
  token?: string;
  circle?: string;
  kind?: string;
};
export type Daily = { day: string; volume_usd: number; rings: number; fills: number };
export type SearchRaw = { rounds: { n: number }[]; txs: { sig: string }[]; wallets: { owner: string }[] };

export const toTx = (f: RawFill): Tx => ({
  id: f.id,
  sig: f.sig,
  ts: f.ts,
  circleId: f.circle || null,
  kind: f.kind,
  a: f.a,
  b: f.b,
  third: f.third,
  qty: f.qty,
  usd: f.usd,
  out: f.out,
  feeUsd: 0,
  wallet: f.wallet,
  counterparties: f.counterparties,
  failed: f.failed,
  round: f.round,
  slot: f.slot,
  bot: f.bot,
});
export const toRound = (r: RawRound): Round => ({ ...r });

export const getFills = async (q: FillQuery, signal?: AbortSignal) => {
  const res = await onGet<{ items: RawFill[]; total: number }>("/idx/fills", {
    signal,
    params: {
      limit: q.limit ?? 50,
      offset: q.offset ?? 0,
      sig: q.sig,
      round: q.round,
      address: q.address,
      token: q.token,
      circle: q.circle,
      kind: q.kind && q.kind !== "all" ? q.kind : undefined,
    },
  });
  return { items: res.data.items.map(toTx), total: res.data.total };
};
export const getXRounds = async (limit: number, offset: number, signal?: AbortSignal) => {
  const res = await onGet<{ items: RawRound[]; total: number }>("/idx/xrounds", {
    signal,
    params: { limit, offset },
  });
  return { items: res.data.items.map(toRound), total: res.data.total };
};
export const getXRound = async (n: number, signal?: AbortSignal) =>
  toRound((await onGet<RawRound>(`/idx/xrounds/${n}`, { signal })).data);
export const getDaily = async (days: number, signal?: AbortSignal) =>
  (await onGet<{ days: Daily[] }>("/idx/daily", { signal, params: { days } })).data.days;
export const getSearch = async (q: string, signal?: AbortSignal) =>
  (await onGet<SearchRaw>("/idx/search", { signal, params: { q } })).data;
