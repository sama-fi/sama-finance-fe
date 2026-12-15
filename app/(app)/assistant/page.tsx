import type { Metadata } from "next";
import { SessionGuard } from "@/components/wallet/session-guard";
import { AssistantScreen } from "@/modules/rebalance/components/global-advisor";

export const metadata: Metadata = { title: "Smart advice" };

export default function Page() {
  return (
    <SessionGuard>
      <AssistantScreen />
    </SessionGuard>
  );
}
