"use client";

import { cx } from "@/utils/cx";

type Option<T extends string> = { value: T; label: string };

/** Mutually exclusive options, used for chart ranges and settings. Announced as a radio group. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  full,
  phoneFull,
  compact,
  className,
}: {
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  label: string;
  full?: boolean;
  phoneFull?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "gap-0.5 bg-field",
        compact ? "rounded-lg p-0.5" : "rounded-xl p-[3px]",
        full ? "flex" : "inline-flex flex-wrap",
        phoneFull && "phone:flex phone:w-full",
        className,
      )}
      role="radiogroup"
      aria-label={label}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            compact
              ? "h-6 rounded-md px-2 text-[11.5px] font-medium"
              : "h-8 rounded-[9px] px-3 text-[13px] font-medium",
            "text-t2 transition hover:text-t1 aria-checked:bg-s2 aria-checked:font-semibold aria-checked:text-t1",
            (full || phoneFull) && "flex-1",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
