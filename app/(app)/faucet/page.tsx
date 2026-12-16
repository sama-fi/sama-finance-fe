import type { Metadata } from "next";
import { SessionGuard } from "@/components/wallet/session-guard";
import Screen from "@/modules/faucet/page";

export const metadata: Metadata = { title: "Faucet" };

export default function Page() {
  return (
    <SessionGuard note="Connect a wallet to receive test tokens.">
      <Screen />
    </SessionGuard>
  );
}
