import type { Metadata } from "next";
import { SessionGuard } from "@/components/wallet/session-guard";
import Screen from "@/modules/target/page";

export const metadata: Metadata = { title: "Target" };

export default function Page() {
  return (
    <SessionGuard>
      <Screen />
    </SessionGuard>
  );
}
