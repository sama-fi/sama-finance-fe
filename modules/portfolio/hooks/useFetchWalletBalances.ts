import { useQuery } from "@tanstack/react-query";
import { getWalletBalances } from "../utils/balances";

export const PORTFOLIO_QUERY_KEY = { BALANCES: "wallet-balances" } as const;

export const useFetchWalletBalances = (owner: string | null) =>
  useQuery({
    queryKey: [PORTFOLIO_QUERY_KEY.BALANCES, owner],
    queryFn: () => getWalletBalances(owner as string),
    enabled: !!owner,
    refetchInterval: 20_000,
  });
