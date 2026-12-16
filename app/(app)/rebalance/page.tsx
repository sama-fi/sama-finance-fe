import type { Metadata } from "next";
import { SessionGuard } from "@/components/wallet/session-guard";
import Screen from "@/modules/rebalance/page";

export const metadata: Metadata = { title: "Rebalance" };

export default function Page() {
  return (
    <SessionGuard>
      <Screen />
    </SessionGuard>
  );
}
