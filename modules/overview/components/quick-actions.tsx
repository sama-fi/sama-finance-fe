"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons/icon";
import { cx } from "@/utils/cx";

const TILE =
  "group flex h-28 flex-col items-start justify-between rounded-[20px] bg-acsoft p-4 text-left text-base font-semibold text-act transition hover:bg-[color-mix(in_srgb,var(--ac)_22%,var(--s1))] active:scale-[.97] phone:h-22 phone:w-30 phone:shrink-0 phone:snap-start phone:rounded-2xl phone:bg-[color-mix(in_srgb,var(--ac)_16%,transparent)] phone:p-3.5 phone:text-sm phone:backdrop-blur-xl";

function Disc({ children }: { children: ReactNode }) {
  return <span className="contents">{children}</span>;
}

function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0 text-act">
      {children}
    </svg>
  );
}

const TARGET = (
  <Glyph>
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M12 5.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13Zm0 4.5a2 2 0 1 0 0 4a2 2 0 0 0 0-4Z"
    />
    <path
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      d="M12 1.75v2.5M12 19.75v2.5M1.75 12h2.5M19.75 12h2.5"
    />
  </Glyph>
);
const CIRCLE = (
  <Glyph>
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M12 1.75a10.25 10.25 0 1 0 0 20.5a10.25 10.25 0 0 0 0-20.5ZM13 8a1 1 0 1 0-2 0v3H8a1 1 0 1 0 0 2h3v3a1 1 0 1 0 2 0v-3h3a1 1 0 1 0 0-2h-3V8Z"
    />
  </Glyph>
);
const SEND = (
  <Glyph>
    <path
      fill="currentColor"
      d="M21.2 2.8c.5.5.62 1.27.32 1.9l-7.4 16.3c-.47 1.03-1.98.93-2.3-.15l-1.6-5.4 4.06-4.06a1 1 0 0 0-1.42-1.42L8.8 14.03l-5.4-1.6c-1.08-.32-1.18-1.83-.15-2.3L19.3 2.48c.63-.3 1.4-.18 1.9.32Z"
    />
  </Glyph>
);

/** Shortcuts: a 2x2 grid on desktop, a swipeable row on phones. */
export function QuickActions() {
  return (
    <div className="grid grid-cols-2 gap-3 phone:-mx-4 phone:flex phone:relative phone:z-10 phone:-mt-4 phone:snap-x phone:scroll-pl-4 phone:gap-2.5 phone:overflow-x-auto phone:px-4 phone:pb-1 phone:[scrollbar-width:none] phone:[&::-webkit-scrollbar]:hidden">
      <Link href="/target" className={TILE}>
        <Disc>{TARGET}</Disc>
        Set target
      </Link>
      <Link href="/swap" className={TILE}>
        <Disc>{CIRCLE}</Disc>
        <span className="phone:hidden">Start a new Circle</span>
        <span className="hidden phone:inline">New Circle</span>
      </Link>
      <Link href="/receive" className={TILE}>
        <Disc>
          <Icon name="deposit" size={24} />
        </Disc>
        Receive
      </Link>
      <Link href="/send" className={TILE}>
        <Disc>{SEND}</Disc>
        Send
      </Link>
      <Link href="/markets" className={cx(TILE, "hidden phone:flex")}>
        <Disc>
          <Icon name="markets" size={24} />
        </Disc>
        Markets
      </Link>
      <Link href="/rebalance" className={cx(TILE, "hidden phone:flex")}>
        <Disc>
          <Icon name="rebalance" size={24} />
        </Disc>
        Rebalance
      </Link>
      <Link href="/explorer" className={cx(TILE, "hidden phone:flex")}>
        <Disc>
          <Icon name="explorer" size={24} />
        </Disc>
        Explorer
      </Link>
      <Link href="/matching" className={cx(TILE, "hidden phone:flex")}>
        <Disc>
          <Icon name="merge" size={24} />
        </Disc>
        How it works
      </Link>
    </div>
  );
}
