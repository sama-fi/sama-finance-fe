import { ExplorerUnavailable } from "@/modules/explorer/components/explorer-unavailable";

export default function Page({ id }: { id: string }) {
  return <ExplorerUnavailable kind="tx" id={id} />;
}
