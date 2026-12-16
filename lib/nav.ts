import type { IconName } from "@/components/icons/icon";
import { env } from "@/lib/env";

export type NavItem = {
  /** Sidebar label and tooltip. */
  label: string;
  href: string;
  icon: IconName;
  /** Tooltip when the sidebar is collapsed, when different from the label. */
  tip?: string;
  /** Extra path prefixes that keep this item highlighted. */
  also?: string[];
};
export type NavSection = { title: string; items: NavItem[] };

export const NAV: NavSection[] = [
  {
    title: "Portfolio",
    items: [
      { label: "Home", href: "/", icon: "home" },
      { label: "Trade", href: "/swap", icon: "rebalance", also: ["/rebalance"] },
      { label: "Target", href: "/target", icon: "target" },
      { label: "Activity", href: "/activity", icon: "activity" },
    ],
  },
  {
    title: "Explore",
    items: [
      { label: "Markets", href: "/markets", icon: "markets" },
      { label: "Circles", href: "/circles", icon: "circles" },
      { label: "Matching", href: "/matching", icon: "merge", tip: "How matching works" },
      { label: "Explorer", href: "/explorer", icon: "explorer" },
      ...(env.cluster === "devnet"
        ? [{ label: "Faucet", href: "/faucet", icon: "water" as const, tip: "Free test tokens" }]
        : []),
    ],
  },
];

/** Phone bottom bar. `swap` is the raised orange button in the middle. */
export const BOTTOM_NAV: Array<{ label: string; href: string; icon: IconName; swap?: boolean }> = [
  { label: "Home", href: "/", icon: "home" },
  { label: "Markets", href: "/markets", icon: "markets" },
  { label: "Swap", href: "/swap", icon: "swap", swap: true },
  { label: "Circles", href: "/circles", icon: "circles" },
  { label: "Activity", href: "/activity", icon: "activity" },
];

export function isActive(pathname: string, item: Pick<NavItem, "href" | "also">): boolean {
  const matches = (base: string) =>
    base === "/" ? pathname === "/" : pathname === base || pathname.startsWith(`${base}/`);
  return matches(item.href) || (item.also ?? []).some(matches);
}
