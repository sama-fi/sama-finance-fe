import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminToken, controlBots, getBotStatus } from "../utils/api";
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
