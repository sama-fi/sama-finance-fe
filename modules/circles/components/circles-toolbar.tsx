"use client";

import { Icon } from "@/components/icons/icon";
import { ViewIcon, type ViewKind } from "@/components/icons/view-icon";
import { Segmented } from "@/components/ui/segmented";
import { Dropdown } from "@/components/ui/dropdown";
import { SheetPill } from "@/components/ui/sheet-select";
import { cx } from "@/utils/cx";
import { SORTS } from "../constants/view";
import type { CircleSort, CircleTab, CircleView } from "../types/circles";

const VIEWS: Array<{ value: CircleView; label: string; icon: ViewKind }> = [
  { value: "list", label: "List", icon: "list" },
  { value: "cards", label: "Cards", icon: "cards" },
];

/** All/your pairs tabs, the sort and the layout switch. */
export function CirclesToolbar({
  tab,
  onTab,
  counts,
  sort,
  onSort,
  view,
  onView,
}: {
  tab: CircleTab;
  onTab: (t: CircleTab) => void;
  counts: Record<CircleTab, number>;
  sort: CircleSort;
  onSort: (s: CircleSort) => void;
  view: CircleView;
  onView: (v: CircleView) => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 phone:flex-nowrap phone:gap-2 phone:overflow-x-auto">
      <div role="radiogroup" aria-label="Show" className="hidden shrink-0 gap-2 phone:flex">
        {(
          [
            ["all", `All ${counts.all}`],
            ["yours", `Your pairs ${counts.yours}`],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={tab === v}
            onClick={() => onTab(v)}
            className="h-9 rounded-full bg-s1 px-4 text-sm font-medium whitespace-nowrap text-t2 transition active:scale-95 aria-checked:bg-t1 aria-checked:font-semibold aria-checked:text-bg"
          >
            {l}
          </button>
        ))}
      </div>
      <div className="hidden shrink-0 phone:block">
        <SheetPill label="Sort by" value={sort} onChange={onSort} options={SORTS} />
      </div>
      <Segmented
        className="phone:hidden"
        label="Show"
        value={tab}
        onChange={onTab}
        options={[
          { value: "all", label: `All circles · ${counts.all}` },
          { value: "yours", label: `Your pairs · ${counts.yours}` },
        ]}
      />
      <Dropdown
        size="md"
        prefix="Sort"
        label="Sort by"
        value={sort}
        onChange={onSort}
        options={SORTS}
        className="ml-auto phone:hidden"
      />
      <div role="group" aria-label="Layout" className="flex gap-0.5 rounded-xl bg-field p-[3px] phone:hidden">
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
