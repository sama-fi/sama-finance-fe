"use client";

import Link from "next/link";
import { SkeletonPage } from "@/components/ui/skeleton";
import { shortAddress } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { Ago } from "../components/badges";
import { CopyButton } from "../components/copy-button";
import { DetailCard } from "../components/detail-card";
import { ExplorerHeader, StatStrip } from "../components/explorer-header";
import { ExplorerSearch } from "../components/explorer-search";
import { TxTable } from "../components/tx-table";
import { useFills, useRound } from "../hooks/useExplorer";
import { usdc } from "../utils/format";

/** The `/explorer/round/[n]` screen: one settled round and the orders in it. */
export default function RoundPage({ n }: { n: number }) {
  const q = useRound(n);
  const fills = useFills({ round: n, limit: 100 });
  const round = q.data;

  if (!round && q.isPending) return <SkeletonPage rows={4} />;
  if (!round) {
    return (
      <div className="mx-auto w-full max-w-300">
        <ExplorerHeader
          crumb="Round"
          title={"Round not found"}
          sub={"No ring settled in this round, or the indexer has not seen it yet."}
        />
        <ExplorerSearch />
      </div>
    );
  }

  const txs = fills.data?.items ?? [];
  return (
    <div className="mx-auto w-full max-w-300">
      <ExplorerHeader
        crumb={`Round #${round.n.toLocaleString("en-US")}`}
        title={`Round #${round.n.toLocaleString("en-US")}`}
        sub={
          <>
            Settled{" "}
            {new Date(round.ts).toLocaleTimeString("en-US", {
              hour: "numeric",
              minute: "2-digit",
              second: "2-digit",
            })}{" "}
            · <Ago ts={round.ts} />
          </>
        }
        right={
          <span className="rounded-full bg-[color-mix(in_srgb,var(--pos)_13%,transparent)] px-2.5 py-1 text-xs font-medium text-pos">
            Settled
          </span>
        }
      />
      <StatStrip
        items={[
          ["Transactions", round.txCount],
          ["Value", usdc(round.volumeUsd)],
          ["Rings", round.rings],
          ["Settled in", `${round.duration} s`],
        ]}
      />
      <DetailCard
        rows={[
          {
            label: "Solana slot",
            value: <span className="tabular-nums">{round.slot.toLocaleString("en-US")}</span>,
          },
          {
            label: "Last settlement",
            value: (
              <>
                <Link
                  href={`/explorer/tx/${round.signature}-0`}
                  className="font-mono text-[13px] hover:text-act"
                >
                  {shortAddress(round.signature, 10, 8)}
                </Link>
                <CopyButton value={round.signature} label="settlement signature" />
              </>
            ),
          },
          {
            label: "Circles",
            value: round.circleIds.map((id, i) => {
              const [a, b] = id.split("-").map((x) => x.toUpperCase());
              return (
                <span key={id}>
                  {i > 0 && ", "}
                  <Link href={`/circles/${id}`} className="text-act hover:underline">
                    {tokenLabel(a!)} ↔ {tokenLabel(b!)}
                  </Link>
                </span>
              );
            }),
          },
          {
            label: "Matched by",
            value: (
              <>
                SAMA matcher <span className="font-normal text-t3">at the reference price</span>
              </>
            ),
          },
          {
            label: "Checked on Solana",
            value: "Every fill within the price guard of the posted price, and at least each order's minimum",
          },
          {
            label: "Neighbours",
            value: (
              <>
                {round.n > 1 && (
                  <Link href={`/explorer/round/${round.n - 1}`} className="text-act hover:underline">
                    #{round.n - 1}
                  </Link>
                )}{" "}
                ·{" "}
                <Link href={`/explorer/round/${round.n + 1}`} className="text-act hover:underline">
                  #{round.n + 1}
                </Link>
              </>
            ),
          },
        ]}
      />
      <h2 className="mt-6 mb-3 text-lg font-semibold">Transactions in this round</h2>
      <TxTable txs={txs} loading={fills.isPending} />
    </div>
  );
}
