import { SessionGuard } from "@/components/wallet/session-guard";
import Screen from "@/modules/send/page";

export const metadata = { title: "Send" };

export default function Page() {
  return (
    <SessionGuard>
      <Screen />
    </SessionGuard>
  );
}
