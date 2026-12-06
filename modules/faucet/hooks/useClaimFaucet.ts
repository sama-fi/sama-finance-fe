import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PORTFOLIO_QUERY_KEY } from "@/modules/portfolio/hooks/useFetchWalletBalances";
import { claimFaucet } from "../utils/api";

export const useClaimFaucet = (address: string | null | undefined) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => claimFaucet(address!),
    onSuccess: () => qc.invalidateQueries({ queryKey: [PORTFOLIO_QUERY_KEY.BALANCES] }),
  });
};
