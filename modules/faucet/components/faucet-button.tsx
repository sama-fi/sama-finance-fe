"use client";

import { buttonClass } from "@/components/ui/button";
import { env } from "@/lib/env";
import { useSession } from "@/components/wallet/session-context";
import { useClaimFaucet } from "../hooks/useClaimFaucet";

/** Devnet only: mints test USDC and tokenized stocks to the connected wallet. */
export function FaucetButton() {
  const { address } = useSession();
  const claim = useClaimFaucet(address);
  if (env.cluster !== "devnet" || !address) return null;
  return (
    <div className="flex flex-col items-start gap-1">
      <button type="button" disabled={claim.isPending} onClick={() => claim.mutate()} className={buttonClass({ variant: "primary" })}>
        {claim.isPending ? "Minting…" : "Get test tokens"}
      </button>
      {claim.isError && <small className="text-neg">{claim.error.message}</small>}
      {claim.isSuccess && <small className="text-pos">Minted {claim.data.minted.map((m) => `${m.amount} ${m.label}`).join(", ")}</small>}
    </div>
  );
}
