"use client";

import { Icon } from "@/components/icons/icon";
import { ViewIcon, type ViewKind } from "@/components/icons/view-icon";
import { ResponsiveSegmented } from "@/components/ui/sheet-select";
import { cx } from "@/utils/cx";
import { MARKET_TABS } from "../constants/market";
import type { MarketTab, MarketView } from "../types/market";

const VIEWS: Array<{ value: MarketView; label: string; icon: ViewKind }> = [
  { value: "list", label: "List", icon: "list" },
  { value: "cards", label: "Cards", icon: "cards" },
];

/** Search, the tab filter and the list/cards switch above the stock list. */
export function MarketToolbar({
  query,
  onQuery,
  tab,
  onTab,
  view,
  onView,
}: {
  query: string;
  onQuery: (q: string) => void;
  tab: MarketTab;
  onTab: (t: MarketTab) => void;
  view: MarketView;
  onView: (v: MarketView) => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <ResponsiveSegmented
        label="Show"
        value={tab}
        onChange={onTab}
        options={MARKET_TABS}
        className="max-w-full overflow-x-auto"
      />
      <label className="ml-auto flex h-10 min-w-48 items-center gap-2 rounded-xl bg-field px-3 text-t3 focus-within:ring-2 focus-within:ring-ac max-[600px]:order-last max-[600px]:w-full">
        <Icon name="search" size={16} />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search stocks"
          aria-label="Search stocks"
          className="w-full bg-transparent text-sm text-t1 outline-none placeholder:text-t3"
        />
      </label>
      <div role="group" aria-label="Layout" className="flex gap-0.5 rounded-xl bg-field p-[3px]">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            type="button"
            aria-label={v.label}
            aria-pressed={view === v.value}
            onClick={() => onView(v.value)}
            className={cx(
              "grid size-8 place-items-center rounded-[9px] text-t2 transition hover:text-t1 aria-pressed:bg-s2 aria-pressed:text-t1",
            )}
          >
            <ViewIcon kind={v.icon} />
          </button>
        ))}
      </div>
    </div>
  );
}
