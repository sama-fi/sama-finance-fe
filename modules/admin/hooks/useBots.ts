import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminToken, controlBots, getBotStatus, getPoolSync, runPoolSync } from "../utils/api";
import type { BotControl } from "../types/admin";

export const ADMIN_QUERY_KEY = { STATUS: "bot-status" } as const;

export const useBotStatus = (enabled: boolean) =>
  useQuery({
    queryKey: [ADMIN_QUERY_KEY.STATUS],
    queryFn: getBotStatus,
    enabled: enabled && !!adminToken.get(),
    refetchInterval: 3000,
    retry: false,
  });

export function useControlBots() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (c: BotControl) => controlBots(c),
    onSuccess: (data) => qc.setQueryData([ADMIN_QUERY_KEY.STATUS], data),
  });
}

export const useAdminPoolSync = (enabled: boolean) =>
  useQuery({
    queryKey: ["pool-sync"],
    queryFn: getPoolSync,
    enabled: enabled && !!adminToken.get(),
    refetchInterval: (q) => (q.state.data?.running ? 1500 : 5000),
    retry: false,
  });

export function useRunPoolSync() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: runPoolSync,
    onSuccess: (data) => qc.setQueryData(["pool-sync"], data),
  });
}
