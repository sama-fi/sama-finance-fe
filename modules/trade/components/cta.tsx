import type { ComponentProps, ReactNode } from "react";
import { cx } from "@/utils/cx";

export type CtaTone = "primary" | "off" | "bad" | "busy";

const CTA: Record<CtaTone, string> = {
  primary: "bg-ac text-acink",
  off: "bg-s2 text-t3",
  bad: "bg-[color-mix(in_srgb,var(--neg)_16%,var(--s1))] text-neg",
  busy: "bg-[color-mix(in_srgb,var(--ac)_18%,var(--s1))] text-act",
};

/** The one call to action under the order pane. */
/** `fill` is drawn behind the label across the whole button, for a progress bar. */
export function Cta({
  tone = "primary",
  className,
  children,
  fill,
  ...rest
}: ComponentProps<"button"> & { tone?: CtaTone; fill?: ReactNode }) {
  return (
    <button
      type="button"
      className={cx(
        "relative mt-3.5 flex h-14 w-full items-center justify-center gap-2.5 overflow-hidden rounded-2xl text-[17px] font-semibold transition active:scale-[.99] disabled:cursor-default disabled:active:scale-100",
        CTA[tone],
        className,
      )}
      {...rest}
    >
      {fill}
      <span className="relative flex items-center gap-2.5">{children}</span>
    </button>
  );
}

/** Small note under the call to action. Buttons inside it read as underlined links. */
export const Note = ({ className, ...rest }: ComponentProps<"p">) => (
  <p
    className={cx(
      "mx-2.5 mt-3 min-h-9.5 text-center text-[13px] text-t3 [&_button]:text-t1 [&_button]:underline [&_button]:underline-offset-3",
      className,
    )}
    {...rest}
  />
);
