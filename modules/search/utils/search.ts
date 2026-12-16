import type { IconName } from "@/components/icons/icon";
import { NAV } from "@/lib/nav";
import type { Circle } from "@/modules/circles/types/circles";
import { tokenLabel } from "@/modules/swap/utils/quote";

export type AppHit = {
  key: string;
  kind: "Stock" | "Circle" | "Page";
  title: string;
  detail: string;
  href: string;
  symbols?: string[];
  icon?: IconName;
};

const PAGES: AppHit[] = [
  ...NAV.flatMap((s) => s.items.filter((item) => item.href !== "/swap")),
  { label: "Swap", href: "/swap", icon: "swap" as const },
  { label: "Rebalance", href: "/rebalance", icon: "rebalance" as const },
].map((i) => ({
  key: `page-${i.href}`,
  kind: "Page",
  title: i.label,
  detail: "Page",
  href: i.href,
  icon: i.icon,
}));

/** Stocks, Circles and pages that match the query, best first. At most eight. */
export function searchApp(
  query: string,
  stocksList: Array<{ symbol: string; name: string }>,
  CIRCLES: Circle[] = [],
): AppHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const symbol = q.replace(/x$/, "");
  const stocks: AppHit[] = stocksList
    .filter((s) => s.symbol.toLowerCase().startsWith(symbol) || s.name.toLowerCase().includes(q))
    .map((s) => ({
      key: `stock-${s.symbol}`,
      kind: "Stock",
      title: `${tokenLabel(s.symbol)} · ${s.name}`,
      detail: "Stock",
      href: `/markets/${s.symbol}`,
      symbols: [s.symbol],
    }));
  const circles: AppHit[] = CIRCLES.filter(
    (c) =>
      `${c.a} ${c.b}`.toLowerCase().includes(symbol) ||
      `${tokenLabel(c.a)} ${tokenLabel(c.b)}`.toLowerCase().includes(q),
  ).map((c) => ({
    key: `circle-${c.id}`,
    kind: "Circle",
    title: `${tokenLabel(c.a)} ↔ ${tokenLabel(c.b)}`,
    detail: "Circle",
    href: `/circles/${c.id}`,
    symbols: [c.a, c.b],
  }));
  const pages = PAGES.filter((p) => p.title.toLowerCase().includes(q));
  return [...stocks.slice(0, 4), ...circles.slice(0, 2), ...pages.slice(0, 2)].slice(0, 8);
}
