"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark, LogoWord } from "@/components/brand/logo";
import { Icon } from "@/components/icons/icon";
import { useTheme } from "@/components/shell/theme-provider";
import { IconButton } from "@/components/ui/button";
import { NAV, isActive, type NavItem } from "@/lib/nav";
import { cx } from "@/utils/cx";

// Collapsed styles apply to the desktop rail only; on phones the sidebar is a drawer and always shows labels.
// Class names are written out in full so Tailwind can see them.

const itemClass = cx(
  "group/nv relative flex h-9 items-center gap-3 whitespace-nowrap rounded-[10px] px-3 text-[15px] font-medium text-t2 transition hover:bg-hov hover:text-t1 active:scale-[.98]",
  "aria-[current=page]:bg-s1 aria-[current=page]:font-semibold aria-[current=page]:text-t1 aria-[current=page]:*:first:text-ac",
  "desk:group-data-[collapsed]/app:mx-auto desk:group-data-[collapsed]/app:w-10 desk:group-data-[collapsed]/app:px-2.5",
);

/** Hover/focus label shown next to an icon when the rail is collapsed. */
function Tip({ children }: { children: string }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute top-1/2 left-13 z-50 hidden -translate-y-1/2 rounded-lg bg-s2 px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-t1 desk:group-data-[collapsed]/app:group-hover/nv:block desk:group-data-[collapsed]/app:group-focus-visible/nv:block"
    >
      {children}
    </span>
  );
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link href={item.href} className={itemClass} aria-current={active ? "page" : undefined}>
      <Icon name={item.icon} />
      <span className="desk:group-data-[collapsed]/app:hidden">{item.label}</span>
      <Tip>{item.tip ?? item.label}</Tip>
    </Link>
  );
}

/** Left rail: brand, navigation sections, docs and help. Collapses to icons on desktop, slides in as a drawer on phones. */
export function Sidebar({
  collapsed,
  onToggleCollapsed,
}: {
  collapsed: boolean;
  onToggleCollapsed: () => void;
}) {
  const pathname = usePathname();
  const { dark, toggle } = useTheme();
  return (
    <aside
      className={cx(
        "fixed inset-y-0 left-0 z-40 flex w-55 flex-col gap-1.5 overflow-hidden bg-bg px-3 pt-4 pb-3.5 transition-[width,translate] duration-200",
        "desk:group-data-[collapsed]/app:w-16 desk:group-data-[collapsed]/app:overflow-visible",
        "phone:hidden",
      )}
      aria-label="Main navigation"
    >
      <div
        className={cx(
          "group/hd relative mb-0.5 flex h-10 items-center justify-between pr-1 pl-2",
          "desk:group-data-[collapsed]/app:mx-auto desk:group-data-[collapsed]/app:mb-3 desk:group-data-[collapsed]/app:size-10 desk:group-data-[collapsed]/app:justify-center desk:group-data-[collapsed]/app:p-0",
        )}
      >
        <Link
          className={cx(
            "flex h-8 items-center transition-opacity",
            "desk:group-data-[collapsed]/app:group-hover/hd:opacity-0 desk:group-data-[collapsed]/app:group-focus-within/hd:opacity-0",
          )}
          href="/"
          aria-label="SAMA home"
        >
          <LogoWord className={cx("h-4 w-auto text-t1", "desk:group-data-[collapsed]/app:hidden")} />
          <LogoMark className={cx("hidden h-6.5 w-5 shrink-0", "desk:group-data-[collapsed]/app:block")} />
        </Link>
        <IconButton
          className={cx(
            "phone:hidden",
            "desk:group-data-[collapsed]/app:absolute desk:group-data-[collapsed]/app:inset-0 desk:group-data-[collapsed]/app:opacity-0 desk:group-data-[collapsed]/app:transition-opacity desk:group-data-[collapsed]/app:group-hover/hd:opacity-100 desk:group-data-[collapsed]/app:focus-visible:opacity-100 desk:group-data-[collapsed]/app:*:-scale-x-100",
          )}
          label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={onToggleCollapsed}
        >
          <Icon name="sidebar" />
        </IconButton>
      </div>
      <nav className="flex flex-col gap-1">
        {NAV.map((section) => (
          <div key={section.title} className="flex flex-col gap-1">
            <div
              className={cx(
                "px-3 pt-3 pb-1 text-xs font-medium whitespace-nowrap text-t2",
                "desk:group-data-[collapsed]/app:invisible desk:group-data-[collapsed]/app:h-3.5 desk:group-data-[collapsed]/app:p-0 desk:group-data-[collapsed]/app:pt-1.5",
              )}
            >
              {section.title}
            </div>
            {section.items.map((item) => (
              <NavLink key={item.href} item={item} active={isActive(pathname, item)} />
            ))}
          </div>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-0.5">
        <a className={itemClass} href="https://docs.samafi.xyz" target="_blank" rel="noreferrer">
          <Icon name="docs" />
          <span className="desk:group-data-[collapsed]/app:hidden">Docs</span>
          <Tip>Docs</Tip>
        </a>
        <a className={itemClass} href="https://docs.samafi.xyz/help" target="_blank" rel="noreferrer">
          <Icon name="help" />
          <span className="desk:group-data-[collapsed]/app:hidden">Get help</span>
          <Tip>Get help</Tip>
        </a>
        {/* Expanded: a labelled row with a sun/moon switch. Collapsed: one icon button that flips the theme. */}
        <div
          className={cx(
            itemClass,
            "justify-between pr-1.5 hover:bg-transparent hover:text-t2 active:scale-100",
          )}
        >
          <button
            type="button"
            onClick={toggle}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex flex-1 items-center gap-3 text-left desk:group-data-[collapsed]/app:justify-center"
          >
            <Icon name={dark ? "moon" : "sun"} />
            <span className="desk:group-data-[collapsed]/app:hidden">Theme</span>
          </button>
          <div
            role="radiogroup"
            aria-label="Theme"
            className="flex rounded-full border border-bd bg-s1 p-0.5 desk:group-data-[collapsed]/app:hidden"
          >
            {([false, true] as const).map((isDark) => (
              <button
                key={String(isDark)}
                type="button"
                role="radio"
                aria-checked={dark === isDark}
                aria-label={isDark ? "Dark" : "Light"}
                onClick={() => dark !== isDark && toggle()}
                className={cx(
                  "grid size-7 place-items-center rounded-full transition",
                  dark === isDark ? "bg-s2 text-t1" : "text-t3 hover:text-t1",
                )}
              >
                <Icon name={isDark ? "moon" : "sun"} size={16} />
              </button>
            ))}
          </div>
          <Tip>{dark ? "Light mode" : "Dark mode"}</Tip>
        </div>
      </div>
    </aside>
  );
}
