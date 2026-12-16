"use client";

import Link from "next/link";
import { TokenLogo } from "@/components/token/token-logo";
import { SkeletonPage } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { compactAmount, tokenAmountPrecise } from "@/lib/format";
import { addressUrl, txUrl } from "@/lib/solana";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { Ago, KindIcon, StatusBadge, WalletLink } from "../components/badges";
import { CopyButton } from "../components/copy-button";
import { DetailCard } from "../components/detail-card";
import { ExplorerHeader } from "../components/explorer-header";
import { ExplorerSearch } from "../components/explorer-search";
import { KIND_LABEL } from "../constants/explorer";
import { useFills } from "../hooks/useExplorer";
import { usdc } from "../utils/format";

/** The `/explorer/tx/[id]` screen: one wallet's leg of a settled ring, who it matched with, and the Solana transaction. `id` is `<signature>-<leg>`. */
export default function TransactionPage({ id }: { id: string }) {
  const sig = id.replace(/-\d+$/, "");
  const leg = id.match(/-(\d+)$/)?.[1];
  const q = useFills({ sig, limit: 10 });
  const all = q.data?.items ?? [];
  const tx = all.find((t) => t.id === id) ?? (leg == null ? all[0] : undefined) ?? all[0];

  if (!tx && q.isPending) return <SkeletonPage rows={3} />;
  if (!tx) {
    return (
      <div className="mx-auto w-full max-w-300">
        <ExplorerHeader
          crumb="Transaction"
          title={"Transaction not found"}
          sub={"The indexer has not seen it. Search again below."}
        />
        <ExplorerSearch />
      </div>
    );
  }

  const others = all.filter((t) => t.id !== tx.id);
  const rate = tx.out > 0 ? tx.qty / tx.out : 0;
  const circle = tx.circleId ? tx.circleId.split("-").map((x) => x.toUpperCase()) : null;

  const status = (
    <>
      <StatusBadge tx={tx} />
      <span className="font-normal text-t2">
        in round{" "}
        <Link href={`/explorer/round/${tx.round}`} className="text-act hover:underline">
          #{tx.round?.toLocaleString("en-US")}
        </Link>
      </span>
    </>
  );

  return (
    <div className="mx-auto flex w-full max-w-250 flex-col gap-4">
      <ExplorerHeader
        crumb="Transaction"
        title="Transaction"
        sub={
          <>
            <span className="break-all font-mono text-[13px]">{tx.sig}</span>
            <CopyButton value={tx.sig} label="transaction signature" />
          </>
        }
      />
      <DetailCard
        rows={[
          { label: "Status", value: status },
          {
            label: "Type",
            value: (
              <>
                <KindIcon tx={tx} size={24} />
                {KIND_LABEL[tx.kind]}
              </>
            ),
          },
          {
            label: "Time",
            value: (
              <>
                {new Date(tx.ts).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                  second: "2-digit",
                })}{" "}
                · <Ago ts={tx.ts} />
              </>
            ),
          },
          {
            label: "Solana slot",
            value: <span className="tabular-nums">{tx.slot.toLocaleString("en-US")}</span>,
          },
          { label: "From", value: <WalletLink address={tx.wallet} bot={tx.bot} />, gap: true },
          {
            label: "Circle",
            value: circle ? (
              <Link href={`/circles/${tx.circleId}`} className="text-act hover:underline">
                {tokenLabel(circle[0]!)} ↔ {tokenLabel(circle[1]!)}
              </Link>
            ) : (
              "–"
            ),
          },
          {
            label: "Matched by",
            value: (
              <>
                SAMA matcher ·{" "}
                <Link href={`/explorer/round/${tx.round}`} className="text-act hover:underline">
                  round #{tx.round?.toLocaleString("en-US")}
                </Link>
              </>
            ),
          },
          {
            label: "Sold",
            value: (
              <>
                <TokenLogo symbol={tx.a} size={20} />
                <b className="tabular-nums">
                  {tokenAmountPrecise(tx.qty, tx.a)} {tokenLabel(tx.a)}
                </b>
                <span className="font-normal text-t3">{usdc(tx.usd)}</span>
              </>
            ),
          },
          {
            label: "Received",
            value: (
              <>
                <TokenLogo symbol={tx.b} size={20} />
                <b className="tabular-nums">
                  {tokenAmountPrecise(tx.out, tx.b)} {tokenLabel(tx.b)}
                </b>
              </>
            ),
          },
          {
            label: "Price",
            value: (
              <>
                {rate ? `1 ${tokenLabel(tx.b)} = ${compactAmount(rate)} ${tokenLabel(tx.a)}` : "–"}{" "}
                <span className="font-normal text-t3">price posted for the round</span>
              </>
            ),
          },
          {
            label: "On Solana",
            value: (
              <>
                <a href={txUrl(tx.sig)} target="_blank" rel="noreferrer" className="text-act hover:underline">
                  Open the transaction
                </a>
                <span className="font-normal text-t3"> · </span>
                <a
                  href={addressUrl(tx.wallet)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-act hover:underline"
                >
                  wallet
                </a>
              </>
            ),
            gap: true,
          },
        ]}
      />
      <Card>
        <h2 className="mb-1 text-lg font-semibold">Matched with</h2>
        <div className="divide-y divide-bd">
          {others.map((o) => (
            <div key={o.id} className="flex items-center justify-between py-2.5 text-sm">
              <WalletLink address={o.wallet} bot={o.bot} />
              <span className="tabular-nums">
                {tokenAmountPrecise(o.qty, o.a)} {tokenLabel(o.a)}
              </span>
            </div>
          ))}
          {!others.length && <p className="py-2.5 text-sm text-t3">No other wallet in this ring.</p>}
        </div>
      </Card>
    </div>
  );
}
