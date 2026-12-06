import { ExplorerUnavailable } from "@/modules/explorer/components/explorer-unavailable";

export default function Page(_props: { token?: string }) {
  return <ExplorerUnavailable kind="txs" />;
}
