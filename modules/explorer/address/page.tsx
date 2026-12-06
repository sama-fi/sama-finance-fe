import { ExplorerUnavailable } from "@/modules/explorer/components/explorer-unavailable";

export default function Page({ address }: { address: string }) {
  return <ExplorerUnavailable kind="address" id={address} />;
}
