"use client";

import Link from "next/link";
import { Ago } from "./components/badges";
import { DailyCharts } from "./components/daily-charts";
import { ExplorerSearch } from "./components/explorer-search";
import { NetworkStats } from "./components/network-stats";
import { RoundTable } from "./components/round-table";
import { TxTable } from "./components/tx-table";
import { useFills, useRounds } from "./hooks/useExplorer";

function Section({ title, href, children }: { title: string; href: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Link href={href} className="text-[13px] font-medium text-t2 hover:text-t1">
          View all
        </Link>
      </div>
      {children}
    </section>
  );
}

/** The `/explorer` screen: search, network figures, daily charts, the latest rounds and transactions. */
export default function ExplorerPage() {
  const roundsQ = useRounds(6);
  const fillsQ = useFills({ limit: 8 });
  const rounds = roundsQ.data?.items ?? [];
  const txs = fillsQ.data?.items ?? [];
  const round = rounds[0];
  return (
    <div className="mx-auto flex w-full max-w-300 flex-col gap-6">
      <div className="mx-auto flex w-full max-w-170 flex-col items-center gap-3 pt-4 text-center">
        <h1 className="text-[32px] leading-tight font-semibold tracking-tight">Explore SAMA</h1>
        <p className="text-sm text-t2">Every order SAMA matches and settles on Solana, as it happens.</p>
        <div className="w-full text-left">
          <ExplorerSearch big />
        </div>
        <div className="flex items-center gap-2 text-[13px] text-t2">
          <i className="size-1.5 animate-pulse rounded-full bg-pos" />
          {round ? (
            <span>
              Round #{round.n.toLocaleString("en-US")} settled <Ago ts={round.ts} />
            </span>
          ) : (
            "Live"
          )}
        </div>
      </div>
      <NetworkStats />
      <DailyCharts />
      <Section title="Latest rounds" href="/explorer/rounds">
        <RoundTable rounds={rounds} loading={roundsQ.isPending} />
      </Section>
      <Section title="Latest transactions" href="/explorer/txs">
        <TxTable txs={txs} loading={fillsQ.isPending} />
      </Section>
      <p className="text-center text-xs text-t3">Live from the SAMA program on Solana devnet.</p>
    </div>
  );
}
