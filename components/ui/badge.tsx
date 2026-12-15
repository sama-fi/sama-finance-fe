import type { ReactNode } from "react";
import { cx } from "@/utils/cx";

export type Tone = "busy" | "steady" | "quiet" | "warn";

const TONE: Record<Tone, string> = {
  busy: "bg-[color-mix(in_srgb,var(--pos)_13%,transparent)] text-pos",
  steady: "bg-matchsoft text-match",
  quiet: "bg-s2 text-t2",
  warn: "bg-[color-mix(in_srgb,var(--warn)_13%,transparent)] text-warn",
};

/** Small status pill, such as how busy a Circle is. */
export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", TONE[tone])}>
      {children}
    </span>
  );
}
