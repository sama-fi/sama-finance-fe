"use client";

import { cx } from "@/utils/cx";

export type ChartKind = "candles" | "line";

const CandlesIcon = () => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className="size-3.5"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
  >
    <path d="M7 3v3M7 16v3M17 5v3M17 18v3" />
    <rect x="5" y="6" width="4" height="10" rx="1" fill="currentColor" stroke="none" />
    <rect x="15" y="8" width="4" height="10" rx="1" fill="currentColor" stroke="none" />
  </svg>
);

const LineIcon = () => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className="size-3.5"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 17l5-6 4 3 4-7 5 5" />
  </svg>
);

const OPTIONS: { value: ChartKind; label: string; icon: () => React.ReactNode }[] = [
  { value: "candles", label: "Candlestick chart", icon: CandlesIcon },
  { value: "line", label: "Line chart", icon: LineIcon },
];

/** Icon-only switch between candlesticks and a line. */
export function ChartTypeToggle({
  value,
  onChange,
  className,
}: {
  value: ChartKind;
  onChange: (v: ChartKind) => void;
  className?: string;
}) {
  return (
    <div
      className={cx("inline-flex gap-0.5 rounded-lg bg-field p-0.5", className)}
      role="radiogroup"
      aria-label="Chart type"
    >
      {OPTIONS.map(({ value: v, label, icon: Icon }) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={v === value}
          aria-label={label}
          title={label}
          onClick={() => onChange(v)}
          className="grid size-6 place-items-center rounded-md text-t2 transition hover:text-t1 aria-checked:bg-s2 aria-checked:text-t1"
        >
          <Icon />
        </button>
      ))}
    </div>
  );
}
