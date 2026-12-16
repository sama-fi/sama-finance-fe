import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { money } from "@/lib/format";

function Stat({
  label,
  value,
  note,
  good,
  loading,
}: {
  label: string;
  value: string;
  note: string;
  good?: boolean;
  loading?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <small className="text-xs text-t3">{label}</small>
      {loading ? (
        <Skeleton className="my-1 h-6 w-28" />
      ) : (
        <b
          className={
            good ? "text-2xl font-semibold tabular-nums text-pos" : "text-2xl font-semibold tabular-nums"
          }
        >
          {value}
        </b>
      )}
      <span className="text-xs text-t2">{note}</span>
    </div>
  );
}

/** Four headline figures across every Circle. */
export function CirclesStats({
  matched,
  swaps,
  circles,
  loading,
}: {
  matched: number;
  swaps: number;
  circles: number;
  loading?: boolean;
}) {
  return (
    <Card className="grid grid-cols-3 gap-4 max-[900px]:grid-cols-1">
      <Stat
        loading={loading}
        label="Matched in 24 hours"
        value={money(matched, 0)}
        note="value sold in settled rings, devnet"
      />
      <Stat
        loading={loading}
        label="Fills in 24 hours"
        value={swaps.toLocaleString("en-US")}
        note="one per wallet in a settled ring"
      />
      <Stat
        loading={loading}
        label="Circles with matches"
        value={circles.toLocaleString("en-US")}
        note="token pairs that settled on devnet"
        good
      />
    </Card>
  );
}
