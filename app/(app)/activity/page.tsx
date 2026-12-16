import type { Metadata } from "next";
import { SessionGuard } from "@/components/wallet/session-guard";
import Screen from "@/modules/activity/page";

export const metadata: Metadata = { title: "Activity" };

export default function Page() {
  return (
    <SessionGuard>
      <Screen />
    </SessionGuard>
  );
}
