import { ExplorerUnavailable } from "@/modules/explorer/components/explorer-unavailable";

export default function Page(_props: { n?: string | number }) {
  return <ExplorerUnavailable kind="round" />;
}
