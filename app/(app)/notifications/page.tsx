import type { Metadata } from "next";
import { SessionGuard } from "@/components/wallet/session-guard";
import Screen from "@/modules/notifications/page";

export const metadata: Metadata = { title: "Notifications" };

export default function Page() {
  return (
    <SessionGuard>
      <Screen />
    </SessionGuard>
  );
}
