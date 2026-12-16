import { SessionGuard } from "@/components/wallet/session-guard";
import Screen from "@/modules/receive/page";

export const metadata = { title: "Receive" };

export default function Page() {
  return (
    <SessionGuard>
      <Screen />
    </SessionGuard>
  );
}
