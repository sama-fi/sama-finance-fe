"use client";

import { useMemo } from "react";
import { money } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/components/wallet/session-context";
import { useRange } from "@/modules/charts/hooks/useRange";
import { HistoryChart, RangeSelect } from "@/modules/charts/components/history-chart";
import { portfolioSeries } from "@/modules/charts/utils/series";
import { useFetchChart } from "@/modules/indexer/hooks/useIndexer";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { setSetting, useMasked, useSettings } from "@/modules/settings/utils/settings";

/** Eye button that hides or shows every balance (the same switch as Settings > Hide balances). */
function EyeToggle() {
  const { hide } = useSettings();
  return (
    <button
      type="button"
      onClick={() => setSetting("hide", !hide)}
      aria-pressed={hide}
      aria-label={hide ? "Show balances" : "Hide balances"}
      className="grid size-8 place-items-center rounded-full text-t2 transition hover:bg-hov hover:text-t1 active:scale-90"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
        <path fill="currentColor" d="M9.75 12a2.25 2.25 0 1 1 4.5 0a2.25 2.25 0 0 1-4.5 0Z" />
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M2 12c0 1.64.425 2.191 1.275 3.296C4.972 17.5 7.818 20 12 20s7.028-2.5 8.725-4.704C21.575 14.192 22 13.639 22 12c0-1.64-.425-2.191-1.275-3.296C19.028 6.5 16.182 4 12 4S4.972 6.5 3.275 8.704C2.425 9.81 2 10.361 2 12Zm10-3.75a3.75 3.75 0 1 0 0 7.5a3.75 3.75 0 0 0 0-7.5Z"
          clipRule="evenodd"
        />
        {hide && (
          <path stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" d="M4.5 19.5L19.5 4.5" />
        )}
      </svg>
    </button>
  );
}

/** Portfolio value, the change over the chosen range and the chart. */
export function ValueHero({ total }: { total: number; now?: number }) {
  const mask = useMasked();
  const { ready } = useSession();
  const { balances, isLoading } = usePortfolio();
  const [range, setRange] = useRange();
  const held = Object.keys(balances)
    .filter((s) => balances[s]! > 0)
    .slice(0, 14);
  const chartQ = useFetchChart(held, range);
  const series = chartQ.data?.series;
  const points = useMemo(
    () => (series ? portfolioSeries(series, balances, total) : []),
    [series, balances, total],
  );
  const first = points[0]?.v ?? 0,
    last = points[points.length - 1]?.v ?? 0;
  const change = points.length > 1 && first > 0 ? ((last - first) / first) * 100 : null;
  const text = money(total);
  const dot = text.lastIndexOf(".");
  const hidden = mask(text) !== text;

  return (
    <section className="relative flex flex-col phone:items-center phone:text-center">
      <div className="absolute top-0 right-0 z-10 flex min-h-7 items-center phone:h-9">
        <RangeSelect range={range} onRange={setRange} />
      </div>
      <div className="flex min-h-7 items-center gap-1 text-sm text-t2 phone:h-9 phone:justify-center">
        Portfolio value
        <EyeToggle />
      </div>
      <div className="mt-1.5 text-[clamp(36px,4.4vw,48px)] leading-[1.15] font-bold tracking-tight tabular-nums max-[600px]:text-4xl">
        {!ready || (isLoading && total === 0) ? (
          <Skeleton className="h-11 w-56 max-w-full phone:mx-auto" />
        ) : (
          <>
            {hidden ? mask(text) : text.slice(0, dot)}
            {!hidden && <span className="text-t3">{text.slice(dot)}</span>}
          </>
        )}
      </div>
      <div className="mt-2 flex w-full flex-wrap items-center gap-2 text-xs text-t3">
        <div className="flex items-center gap-2">
          {change != null && !hidden && (
            <b className={change >= 0 ? "text-pos" : "text-neg"}>
              {change >= 0 ? "+" : ""}
              {change.toFixed(2)}% {range === "1" ? "today" : range === "7" ? "this week" : "this month"}
            </b>
          )}
        </div>
      </div>
      <HistoryChart
        className="mt-5 w-full text-left"
        fill
        loading={!ready || chartQ.isLoading}
        points={hidden ? [] : points}
        range={range}
        onRange={setRange}
        bare
        format={(v) => money(v)}
        label="Portfolio value"
        empty={
          hidden
            ? "Balances are hidden."
            : total > 0
              ? "Loading the price history…"
              : "Claim test tokens or deposit to see your balance history."
        }
      />
    </section>
  );
}
