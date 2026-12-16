import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PORTFOLIO_QUERY_KEY } from "@/modules/portfolio/hooks/useFetchWalletBalances";
import { env } from "@/lib/env";
import { claimFaucet, getFaucetInfo } from "../utils/api";

const FAUCET_INFO_KEY = "faucet-info";

/** Limits, and how long this wallet still has to wait. */
export const useFaucetInfo = (address: string | null | undefined) =>
  useQuery({
    queryKey: [FAUCET_INFO_KEY, address],
    queryFn: ({ signal }) => getFaucetInfo(address!, signal),
    enabled: !!address && env.cluster === "devnet",
    staleTime: 15_000,
  });

export const useClaimFaucet = (address: string | null | undefined) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ symbols, token }: { symbols: string[]; token?: string }) =>
      claimFaucet(address!, symbols, token),
    onSettled: () => qc.invalidateQueries({ queryKey: [FAUCET_INFO_KEY, address] }),
    onSuccess: () => qc.invalidateQueries({ queryKey: [PORTFOLIO_QUERY_KEY.BALANCES] }),
  });
};
