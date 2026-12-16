"use client";

import { motion } from "motion/react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icon } from "@/components/icons/icon";
import { cx } from "@/utils/cx";

/** Small caption ("Price", "Matched 24h"). */
export const Caption = ({ className, ...rest }: ComponentProps<"div">) => (
  <div className={cx("text-xs font-medium text-t3", className)} {...rest} />
);

/** Blue dot with an expanding ring, to say "live". */
export function PulseDot() {
  return (
    <span className="relative inline-block size-1.75 rounded-full bg-match">
      <motion.span
        className="absolute inset-0 rounded-full bg-match"
        animate={{ scale: [1, 3.2], opacity: [0.5, 0] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
      />
    </span>
  );
}

/** Heading of a side card: optional live dot, title, and a label on the right. */
export function CardHeading({ title, live, right }: { title: string; live?: boolean; right?: ReactNode }) {
  return (
    <div className="mb-1 flex items-center justify-between">
      <h2 className="flex items-center gap-2 text-sm font-semibold tracking-normal">
        {live && <PulseDot />}
        {title}
      </h2>
      {right && <span className="text-xs font-medium text-t3">{right}</span>}
    </div>
  );
}

const ROW_ICON = {
  match: "bg-matchsoft text-match",
  agent: "bg-agentsoft text-agent",
  you: "bg-acsoft text-ac",
  jupiter: "bg-s2 text-t2",
} as const;

/** Round icon tile at the start of a list row. */
export function RowIcon({ tone, children }: { tone: keyof typeof ROW_ICON; children: ReactNode }) {
  return (
    <span className={cx("grid size-7.5 shrink-0 place-items-center rounded-full", ROW_ICON[tone])}>
      {children}
    </span>
  );
}

type RowProps = {
  lead: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  trail?: ReactNode;
  href?: string;
  onClick?: () => void;
  enter?: boolean;
};

/** A row of a side list: leading slot, two lines of text, trailing text. A link when `href` is set, a button for `onClick`. */
export function ListRow({ lead, title, detail, trail, href, onClick, enter }: RowProps) {
  const inner = (
    <>
      {lead}
      <span className="flex flex-1 flex-col">
        <span className="overflow-hidden text-[13px] font-medium text-ellipsis whitespace-nowrap transition-colors group-hover/row:text-act">
          {title}
        </span>
        {detail && (
          <span className="overflow-hidden text-xs text-ellipsis whitespace-nowrap text-t2">{detail}</span>
        )}
      </span>
      {trail && <span className="text-xs whitespace-nowrap text-t3 tabular-nums">{trail}</span>}
    </>
  );
  const cls = "group/row flex w-full items-center gap-2.5 rounded-[10px] py-2 text-left text-t1";
  const entry = enter
    ? {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.5, ease: [0.2, 0.8, 0.2, 1] as const },
      }
    : {};
  return (
    <motion.div {...entry}>
      {href ? (
        <Link href={href} className={cls}>
          {inner}
        </Link>
      ) : onClick ? (
        <button type="button" className={cls} onClick={onClick}>
          {inner}
        </button>
      ) : (
        <div className={cls}>{inner}</div>
      )}
    </motion.div>
  );
}

/** "View all" link under a list. */
export function ViewAll({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 py-1.5 text-[13px] font-medium text-t2 hover:text-t1"
    >
      {children}
      <Icon name="chev-right" size={14} />
    </Link>
  );
}
