"use client";

import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useFetchConfig } from "@/modules/config/hooks/useFetchConfig";
import { addressUrl, txUrl } from "@/lib/solana";

/**
 * The SAMA explorer (rounds, transactions, wallets) is built from the indexer, which does not exist yet. Until it does,
 * this page says so and points at the real Solana Explorer for the program and for the thing being looked up.
 */
export function ExplorerUnavailable({ kind, id }: { kind: "home" | "round" | "rounds" | "tx" | "txs" | "address"; id?: string }) {
  const { data } = useFetchConfig();
  const program = data?.program_id;
  const target = kind === "tx" && id ? txUrl(id) : kind === "address" && id ? addressUrl(id) : program ? addressUrl(program) : null;
  const label = kind === "tx" ? "Open this transaction on Solana Explorer" : kind === "address" ? "Open this wallet on Solana Explorer" : "Open the SAMA program on Solana Explorer";
  return (
    <Card className="mx-auto my-10 max-w-130">
      <EmptyState
        icon="explorer"
        title="The SAMA explorer needs the indexer"
        action={
          target ? (
            <a href={target} target="_blank" rel="noreferrer" className="rounded-xl bg-s2 px-4 py-2 text-sm font-medium hover:bg-hov">
              {label}
            </a>
          ) : undefined
        }
      >
        Rounds, matches and per-wallet history are built from on-chain events. They appear here once the indexer reads the deployed program.
      </EmptyState>
    </Card>
  );
}
