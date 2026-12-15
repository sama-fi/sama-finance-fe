"use client";

import { ChartSkeleton } from "@/components/charts/chart-skeleton";
import { LineChart } from "@/components/charts/line-chart";
import { Dropdown } from "@/components/ui/dropdown";
import { cx } from "@/utils/cx";
import { RANGES, type Point, type RangeDays } from "../utils/series";

type Props = {
  points: Point[];
  range: RangeDays;
  onRange: (r: RangeDays) => void;
  format: (v: number) => string;
  label: string;
  /** Said when there are fewer than two real points. */
  empty: string;
  className?: string;
  /** The caller shows the range switch itself (see `RangeSelect`), for example beside a price. */
  bare?: boolean;
  /** Grow to the height the parent gives (the parent must be a flex column), so the chart can meet the element below it. */
  fill?: boolean;
  /** A short line under the chart, such as a note that trading is thin. */
  note?: string;
  /** Data is still on its way: show the animated placeholder instead of the empty line. */
  loading?: boolean;
};

/** The time range as a dropdown that shows only the chosen range. */
export function RangeSelect({
  range,
  onRange,
  className,
}: {
  range: RangeDays;
  onRange: (r: RangeDays) => void;
  className?: string;
}) {
  return (
    <Dropdown
      label="Chart range"
      value={range}
      options={[...RANGES]}
      onChange={onRange}
      className={className}
    />
  );
}

/** A range switch and a line chart of real recorded points; no line is drawn from fewer than two. */
export function HistoryChart({
  points,
  range,
  onRange,
  format,
  label,
  empty,
  className,
  bare,
  fill,
  note,
  loading,
}: Props) {
  const ok = points.length >= 2;
  const first = points[0]?.v ?? 0,
    last = points[points.length - 1]?.v ?? 0;
  const up = last >= first;
  return (
    <div className={cx(fill && "flex min-h-0 flex-1 flex-col", className)}>
      {!bare && (
        <div className="mb-2 flex items-center justify-between">
          <span
            className={cx(
              "text-sm font-semibold tabular-nums",
              !ok ? "text-t3" : up ? "text-pos" : "text-neg",
            )}
          >
            {ok && first > 0 ? `${up ? "+" : ""}${(((last - first) / first) * 100).toFixed(2)}%` : "\u00a0"}
          </span>
          <RangeSelect range={range} onRange={onRange} />
        </div>
      )}
      <div className={cx("relative", fill ? "min-h-44 flex-1" : "h-44")}>
        {loading && !ok ? (
          <ChartSkeleton />
        ) : ok ? (
          <LineChart
            data={points.map((p) => p.v)}
            color={up ? "var(--pos)" : "var(--neg)"}
            baseline
            format={format}
            label={label}
          />
        ) : (
          <p className="grid h-full place-items-center text-center text-[13px] text-t3">{empty}</p>
        )}
      </div>
      {note && <p className="mt-2 text-[11.5px] text-t3">{note}</p>}
    </div>
  );
}
