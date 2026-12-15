"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons/icon";
import { TokenLogo } from "@/components/token/token-logo";
import { ResponsiveSegmented } from "@/components/ui/sheet-select";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { ExplorerHeader, LiveDot } from "../components/explorer-header";
import { ExplorerSearch } from "../components/explorer-search";
import { Pager } from "../components/pager";
import { TxTable } from "../components/tx-table";
import { PAGE_SIZE, TX_FILTERS } from "../constants/explorer";
import type { TxFilter } from "../types/explorer";
import { useFills } from "../hooks/useExplorer";

/** The `/explorer/txs` screen: every order, newest first, filtered by type and optionally by token. */
export default function TransactionsPage({ token }: { token?: string }) {
  const [filter, setFilter] = useState<TxFilter>("all");
  const [page, setPage] = useState(0);
  // Type, token and page are all asked of the server, so the count and the pages are for the whole filtered list.
  const q = useFills({ limit: PAGE_SIZE, offset: page * PAGE_SIZE, token, kind: filter });
  const list = q.data?.items ?? [];

  return (
    <div className="mx-auto w-full max-w-300">
      <ExplorerHeader
        crumb="Transactions"
        title="Transactions"
        sub="Every order that went through SAMA, newest first."
        right={<LiveDot />}
      />
      <div className="mb-4">
        <ExplorerSearch />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <ResponsiveSegmented
          label="Type"
          value={filter}
          onChange={(f) => {
            setFilter(f);
            setPage(0);
          }}
          options={TX_FILTERS}
          className="max-w-full overflow-x-auto"
        />
        {token && (
          <Link
            href="/explorer/txs"
            className="inline-flex h-9 items-center gap-2 rounded-full bg-s2 pr-3 pl-2 text-[13px] font-medium hover:bg-hov"
          >
            <TokenLogo symbol={token} size={20} />
            {tokenLabel(token)}
            <Icon name="close" size={14} />
          </Link>
        )}
        <span className="ml-auto text-[13px] text-t3">
          {(q.data?.total ?? 0).toLocaleString("en-US")} total
        </span>
      </div>
      <TxTable txs={list} loading={q.isPending} />
      <Pager page={page} size={PAGE_SIZE} total={q.data?.total ?? 0} onPage={setPage} />
    </div>
  );
}
