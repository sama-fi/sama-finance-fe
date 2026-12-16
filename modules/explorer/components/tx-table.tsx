"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@/components/icons/icon";
import Link from "next/link";
import { TokenLogo } from "@/components/token/token-logo";
import { shortAddress, tokenAmountPrecise } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { cx } from "@/utils/cx";
import { KIND_LABEL } from "../constants/explorer";
import type { Tx } from "../types/explorer";
import { useSession } from "@/components/wallet/session-context";
import { usdc } from "../utils/format";
import { Ago, KindIcon, StatusBadge } from "./badges";

const COLS =
  "grid grid-cols-[minmax(0,1.1fr)_1fr_minmax(0,2.8fr)_1fr_80px_70px_90px_70px] items-center gap-3 max-[1100px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1.8fr)_80px_90px] max-[600px]:grid-cols-[minmax(0,1fr)_90px]";
const HIDE_MD = "max-[1100px]:hidden";
const HIDE_SM = "max-[600px]:hidden";

/** Table of transactions: signature, type, swap, sender, value, saving, round and age. */
export function TxTable({ txs, empty, loading }: { txs: Tx[]; empty?: string; loading?: boolean }) {
  const { address: me } = useSession();
  const isMe = (a: string) => a === me;
  return (
    <div
      role="table"
      aria-label="Transactions"
      className="overflow-hidden rounded-[20px] border border-cardbd bg-s1 px-3 py-2"
    >
      <div role="row" className={cx(COLS, "px-2 pb-2 text-xs font-medium text-t3")}>
        <span>Transaction</span>
        <span className={HIDE_MD}>Type</span>
        <span className={HIDE_SM}>Swap</span>
        <span className={HIDE_MD}>From</span>
        <span className="text-right">Value</span>
        <span className={cx("text-right", HIDE_MD)}>Wallets</span>
        <span className={HIDE_SM}>Round</span>
        <span className={HIDE_MD}>Age</span>
      </div>
      {txs.map((t) => (
        <Link
          key={t.id}
          role="row"
          href={`/explorer/tx/${t.id}`}
          className={cx(
            COLS,
            "rounded-xl border-t border-bd px-2 py-2.5 text-sm tabular-nums transition first:border-0 hover:bg-hov",
          )}
        >
          <span className="flex items-center gap-2.5">
            <KindIcon tx={t} />
            <b className="font-mono text-[13px] font-semibold">{shortAddress(t.sig, 6, 4)}</b>
          </span>
          <span className={cx("text-t2", HIDE_MD)}>{t.failed ? "Failed" : KIND_LABEL[t.kind]}</span>
          <span className={cx("flex min-w-0 items-center gap-1.5 max-[600px]:hidden")}>
            <TokenLogo symbol={t.a} size={20} />
            <span className="truncate">
              {tokenAmountPrecise(t.qty, t.a)} {tokenLabel(t.a)}
            </span>
            <span className="text-t3">→</span>
            <TokenLogo symbol={t.b} size={20} />
            <span className="truncate">
              {t.failed ? "–" : `${tokenAmountPrecise(t.out, t.b)} ${tokenLabel(t.b)}`}
            </span>
          </span>
          <span className={cx(isMe(t.wallet) && "text-act", HIDE_MD)}>
            {isMe(t.wallet) ? "You" : <span className="font-mono text-[13px]">{shortAddress(t.wallet)}</span>}
          </span>
          <span className="text-right">{usdc(t.usd)}</span>
          <span className={cx("text-right text-t3", HIDE_MD)}>{t.counterparties.length + 1}</span>
          <span className={HIDE_SM}>
            {t.round ? `#${t.round.toLocaleString("en-US")}` : <StatusBadge tx={t} />}
          </span>
          <span className={cx("text-t2", HIDE_MD)}>
            <Ago ts={t.ts} />
          </span>
        </Link>
      ))}
      {!txs.length && loading && (
        <div role="status" aria-label="Loading">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 border-t border-bd px-2 py-3.5 first:border-0">
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3.5 flex-1 max-[600px]:hidden" />
              <Skeleton className="h-3.5 w-16" />
            </div>
          ))}
        </div>
      )}
      {!txs.length && !loading && (
        <p className="px-2 py-6 text-t3">
          {empty ?? "No transactions here yet. New ones show up as they happen."}
        </p>
      )}
    </div>
  );
}
