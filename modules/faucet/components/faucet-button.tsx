"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { env } from "@/lib/env";
import { useSession } from "@/components/wallet/session-context";

/** Devnet only: opens the faucet screen, where the human check and the limits live. */
export function FaucetButton() {
  const { address } = useSession();
  if (env.cluster !== "devnet" || !address) return null;
  return (
    <Link href="/faucet" className={buttonClass({ variant: "primary" })}>
      Get test tokens
    </Link>
  );
}
