"use client";

import { useMemo } from "react";
import { LineChart } from "@/components/charts/line-chart";
import { ChartSkeleton } from "@/components/charts/chart-skeleton";
import { Card } from "@/components/ui/card";
import { compactMoney } from "@/lib/format";
import { useDaily } from "../hooks/useExplorer";

function Chart({
  title,
  note,
  data,
  format,
}: {
  title: string;
  note: string;
  data: number[];
  format: (v: number) => string;
}) {
  return (
    <Card>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className="text-xs text-t3">{note}</span>
      </div>
      <div className="relative h-40">
        <LineChart data={data} color="var(--match)" format={format} label={title} />
      </div>
    </Card>
  );
}

/** Seven days of matched volume and fills, from the indexer. */
export function DailyCharts() {
  const dailyQ = useDaily(7);
  const days = dailyQ.data ?? [];
  const volumeSeries = useMemo(() => days.map((d) => d.volume_usd), [days]);
  const txSeries = useMemo(() => days.map((d) => d.fills), [days]);
  if (dailyQ.isPending)
    return (
      <div role="status" aria-label="Loading" className="grid grid-cols-2 gap-4 max-[900px]:grid-cols-1">
        {[0, 1].map((i) => (
          <Card key={i}>
            <div className="mb-3 h-6" />
            <div className="h-40">
              <ChartSkeleton />
            </div>
          </Card>
        ))}
      </div>
    );
  if (days.length < 2) return null;
  return (
    <div className="grid grid-cols-2 gap-4 max-[900px]:grid-cols-1">
      <Chart title="Daily matched volume" note="Last 7 days, USD" data={volumeSeries} format={compactMoney} />
      <Chart
        title="Daily fills"
        note="Last 7 days"
        data={txSeries}
        format={(v) => Math.round(v).toLocaleString("en-US")}
      />
    </div>
  );
}
