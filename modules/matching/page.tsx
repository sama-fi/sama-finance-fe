"use client";

import { Card } from "@/components/ui/card";
import { compactMoney } from "@/lib/format";
import { useFetchStats } from "@/modules/indexer/hooks/useIndexer";
import { totals } from "@/modules/circles/utils/circles";
import { PRICE_GUARD_PCT } from "@/modules/swap/constants/swap";
import { FactCard } from "./components/fact-card";
import { StepGrid } from "./components/step-grid";
import { OPEN_QUESTIONS, PROGRAM_CHECKS } from "./constants/matching";

function Stat({ label, value, note, good }: { label: string; value: string; note: string; good?: boolean }) {
  return (
    <Card className="flex flex-col gap-1">
      <small className="text-xs text-t3">{label}</small>
      <b className={good ? "text-2xl font-semibold tabular-nums text-pos" : "text-2xl font-semibold tabular-nums"}>{value}</b>
      <span className="text-xs text-t2">{note}</span>
    </Card>
  );
}

/** The `/matching` screen: a plain-language explanation of rounds, matching and settlement. */
export default function MatchingPage() {
  const stats = useFetchStats().data;
  return (
    <div className="mx-auto flex w-full max-w-250 flex-col gap-5">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight">How matching works</h1>
        <p className="mt-1 text-sm text-t2">Rotate stocks with one signature, at a fair price. Nothing trades unless it is matched.</p>
      </div>
      <StepGrid />
      <div className="grid grid-cols-4 gap-4 max-[900px]:grid-cols-2">
        <Stat label="Round length" value="45 s" note="devnet batch window; orders sealed until it closes" />
        <Stat label="Price guard" value={`${PRICE_GUARD_PCT.toFixed(1)}%`} note="max distance from the reference" />
        <Stat label="Matched in 24 hours" value={compactMoney(stats?.volume_24h_usd ?? 0)} note={`${(stats?.rings_24h ?? 0).toLocaleString("en-US")} rings settled on devnet`} />
        <Stat label="Rings settled" value={(stats?.rings ?? 0).toLocaleString("en-US")} note="all time, devnet" good />
      </div>
      <div className="grid grid-cols-2 gap-4 max-[900px]:grid-cols-1">
        <FactCard title="What the program checks" facts={PROGRAM_CHECKS} />
        <FactCard title="Later: open resolvers" note="Once there is enough volume, outside resolvers, including AI agents, could compete to find better matches. It is on the roadmap, not in this version, because it first needs answers to:" facts={OPEN_QUESTIONS} />
      </div>
      <p className="text-center text-xs text-t3">Figures come from the SAMA program on Solana devnet. Part of the traffic is placed by SAMA test bots.</p>
    </div>
  );
}
