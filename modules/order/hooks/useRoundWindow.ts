import { useQuery } from "@tanstack/react-query";
import { getWindow } from "../utils/bot-api";

export const useRoundWindow = () =>
  useQuery({
    queryKey: ["round-window"],
    queryFn: ({ signal }) => getWindow(signal),
    refetchInterval: 3000,
    retry: false,
  });
