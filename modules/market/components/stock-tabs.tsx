"use client";

import { useRef, type KeyboardEvent } from "react";
import type { StockTab } from "@/modules/market/components/stock-glance";
import { cx } from "@/utils/cx";

export const TAB_LABEL: Record<StockTab, string> = {
  overview: "Overview",
  stats: "Stats",
  analysis: "Analysis",
  company: "Company",
  news: "News",
};

/** Tabs for the sections of a stock page: arrows move between them, the panel below follows. */
export function StockTabs({
  tabs,
  value,
  onChange,
}: {
  tabs: StockTab[];
  value: StockTab;
  onChange: (t: StockTab) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent) => {
    const i = tabs.indexOf(value);
    const next =
      e.key === "ArrowRight"
        ? tabs[(i + 1) % tabs.length]
        : e.key === "ArrowLeft"
          ? tabs[(i - 1 + tabs.length) % tabs.length]
          : e.key === "Home"
            ? tabs[0]
            : e.key === "End"
              ? tabs[tabs.length - 1]
              : null;
    if (!next) return;
    e.preventDefault();
    onChange(next);
    list.current?.querySelector<HTMLButtonElement>(`#tab-${next}`)?.focus();
  };
  return (
    <div
      ref={list}
      role="tablist"
      aria-label="Sections"
      onKeyDown={onKey}
      className="flex gap-1 overflow-x-auto rounded-2xl bg-field p-1"
    >
      {tabs.map((t) => (
        <button
          key={t}
          id={`tab-${t}`}
          type="button"
          role="tab"
          aria-selected={t === value}
          aria-controls="stock-panel"
          tabIndex={t === value ? 0 : -1}
          onClick={() => onChange(t)}
          className={cx(
            "h-9 shrink-0 rounded-xl px-4 text-sm font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-ac",
            t === value ? "bg-s2 font-semibold text-t1" : "text-t2 hover:text-t1",
          )}
        >
          {TAB_LABEL[t]}
        </button>
      ))}
    </div>
  );
}
