import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "@/utils/cx";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "primary" | "ghost";
  size?: "md" | "sm";
  /** Full-width, 52px tall call to action. */
  wide?: boolean;
  danger?: boolean;
  children: ReactNode;
};

/** Class names for a button, so links (`<Link>`) can look like one. */
export function buttonClass({
  variant = "default",
  size = "md",
  wide,
  danger,
}: Pick<ButtonProps, "variant" | "size" | "wide" | "danger">): string {
  return cx(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100",
    wide
      ? "h-13 w-full rounded-2xl text-base"
      : size === "sm"
        ? "h-9 rounded-xl px-3.5 text-sm"
        : "h-11 rounded-[14px] px-4.5 text-[15px]",
    variant === "primary" &&
      "bg-ac text-acink hover:bg-[color-mix(in_srgb,var(--ac)_88%,#fff_12%)] disabled:bg-s2 disabled:text-t2 disabled:opacity-100",
    variant === "ghost" && "bg-transparent text-t2 hover:bg-hov hover:text-t1",
    variant === "default" && "bg-s2 text-t1 hover:bg-[color-mix(in_srgb,var(--s2)_80%,var(--t1)_8%)]",
    danger && "text-neg",
  );
}

export function Button({
  variant,
  size,
  wide,
  danger,
  className,
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button type={type} className={cx(buttonClass({ variant, size, wide, danger }), className)} {...rest}>
      {children}
    </button>
  );
}

/** Square 40px icon button: top bar actions, modal close. */
export function IconButton({
  label,
  className,
  type = "button",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return (
    <button
      type={type}
      className={cx(
        "relative inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-t2 transition hover:bg-hov hover:text-t1 active:scale-95",
        className,
      )}
      aria-label={label}
      {...rest}
    >
      {children}
    </button>
  );
}
