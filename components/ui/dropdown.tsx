"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/icons/icon";
import { cx } from "@/utils/cx";

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  /** Accessible name of the control. */
  label: string;
  /** Muted text before the current choice, such as "Sort". */
  prefix?: string;
  /** `sm` is the compact pill for chart toolbars; `md` matches the other 40px controls. */
  size?: "sm" | "md";
  /** Which edge of the button the menu lines up with. */
  align?: "left" | "right";
  className?: string;
};

/**
 * A dropdown that shows only the current choice. The menu is frosted glass: translucent, blurred, rounded, and it fades
 * and un-blurs in and out; the chosen option is marked by a filled background. Keyboard: arrows move, Enter or Space picks, Escape closes. Closes on an outside click.
 */
export function Dropdown<T extends string>({
  value,
  options,
  onChange,
  label,
  prefix,
  size = "sm",
  align = "right",
  className,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const reduce = useReducedMotion();
  const id = useId();
  const selected = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const current = options[selected]?.label ?? value;

  const close = useCallback((refocus = false) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);

  const show = () => {
    setActive(selected);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const pick = (i: number) => {
    const o = options[i];
    if (o) onChange(o.value);
    close(true);
  };

  const onKey = (e: KeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      close(true);
    } else if (e.key === "Tab") close();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + options.length) % options.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(options.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(active);
    }
  };

  const hidden = reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -6, filter: "blur(10px)" };
  const shown = reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0, filter: "blur(0px)" };

  return (
    <div ref={root} className={cx("relative inline-block", className)} onKeyDown={onKey}>
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`${label}: ${current}`}
        onClick={() => (open ? close() : show())}
        className={cx(
          "inline-flex items-center gap-1 bg-field font-semibold whitespace-nowrap text-t1 transition hover:bg-hov focus-visible:ring-2 focus-visible:ring-ac focus-visible:outline-none active:scale-95",
          size === "sm" ? "h-7 rounded-lg pr-1.5 pl-2.5 text-xs" : "h-10 rounded-xl pr-2.5 pl-3 text-[13px]",
        )}
      >
        {prefix && <span className="font-normal text-t2">{prefix}</span>}
        {current}
        <Icon
          name="chev-down"
          size={size === "sm" ? 14 : 16}
          className={cx("text-t2 transition-transform duration-200", open && "rotate-180")}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            id={id}
            role="listbox"
            aria-label={label}
            aria-activedescendant={`${id}-${active}`}
            initial={hidden}
            animate={shown}
            exit={hidden}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: align === "right" ? "top right" : "top left" }}
            className={cx(
              "absolute z-50 mt-2 list-none rounded-2xl border border-t1/10 bg-s1/65 p-1.5 shadow-(--pop) backdrop-blur-xl backdrop-saturate-150",
              size === "sm" ? "min-w-[max(100%,9rem)]" : "min-w-[max(100%,12rem)]",
              align === "right" ? "right-0" : "left-0",
            )}
          >
            {options.map((o, i) => (
              <li
                key={o.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={o.value === value}
                onPointerEnter={() => setActive(i)}
                onClick={() => pick(i)}
                className={cx(
                  "block cursor-pointer rounded-xl px-4 py-2.5 text-sm whitespace-nowrap text-t1 transition-colors",
                  o.value === value ? "bg-t1/15 font-semibold" : i === active && "bg-t1/[.07]",
                )}
              >
                {o.label}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
