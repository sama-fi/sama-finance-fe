import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getDaily, getFills, getSearch, getXRound, getXRounds, type FillQuery } from "../utils/api";

export const EXPLORER_QUERY_KEY = {
  FILLS: "x-fills",
  ROUNDS: "x-rounds",
  ROUND: "x-round",
  DAILY: "x-daily",
  SEARCH: "x-search",
} as const;

/** Orders (wallet legs of settled rings), newest first. Refreshes every few seconds so new rings appear as they settle. */
export const useFills = (q: FillQuery, enabled = true) =>
  useQuery({
    queryKey: [EXPLORER_QUERY_KEY.FILLS, q],
    queryFn: ({ signal }) => getFills(q, signal),
    refetchInterval: 6000,
    placeholderData: keepPreviousData,
    enabled,
  });
export const useRounds = (limit: number, offset = 0) =>
  useQuery({
    queryKey: [EXPLORER_QUERY_KEY.ROUNDS, limit, offset],
    queryFn: ({ signal }) => getXRounds(limit, offset, signal),
    refetchInterval: 6000,
    placeholderData: keepPreviousData,
  });
export const useRound = (n: number) =>
  useQuery({
    queryKey: [EXPLORER_QUERY_KEY.ROUND, n],
    queryFn: ({ signal }) => getXRound(n, signal),
    retry: false,
  });
export const useDaily = (days = 7) =>
  useQuery({
    queryKey: [EXPLORER_QUERY_KEY.DAILY, days],
    queryFn: ({ signal }) => getDaily(days, signal),
    refetchInterval: 30_000,
  });
export const useServerSearch = (q: string) =>
  useQuery({
    queryKey: [EXPLORER_QUERY_KEY.SEARCH, q],
    queryFn: ({ signal }) => getSearch(q, signal),
    enabled: q.trim().length >= 1,
    staleTime: 15_000,
    placeholderData: keepPreviousData,
  });
