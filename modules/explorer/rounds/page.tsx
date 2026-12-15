"use client";

import { useState } from "react";
import { Pager } from "../components/pager";
import { ExplorerHeader, LiveDot } from "../components/explorer-header";
import { ExplorerSearch } from "../components/explorer-search";
import { RoundTable } from "../components/round-table";
import { PAGE_SIZE } from "../constants/explorer";
import { useRounds } from "../hooks/useExplorer";

/** The `/explorer/rounds` screen: each round settles a batch of matched orders on Solana in one transaction. */
export default function RoundsPage() {
  const [page, setPage] = useState(0);
  const q = useRounds(PAGE_SIZE, page * PAGE_SIZE);
  const rounds = q.data?.items ?? [];
  return (
    <div className="mx-auto w-full max-w-300">
      <ExplorerHeader
        crumb="Rounds"
        title="Rounds"
        sub="Each round settles a batch of matched orders on Solana in one transaction."
        right={<LiveDot />}
      />
      <div className="mb-4">
        <ExplorerSearch />
      </div>
      <RoundTable rounds={rounds} loading={q.isPending} />
      <Pager page={page} size={PAGE_SIZE} total={q.data?.total ?? 0} onPage={setPage} />
    </div>
  );
}
