"use client";

import { useRouter } from "next/navigation";
import { useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/icons/icon";
import { TokenStack } from "@/components/token/token-logo";
import { cx } from "@/utils/cx";
import { searchApp } from "../utils/search";

/** Search in the top bar: stocks, Circles and pages. Arrows move, Enter opens, Escape closes. */
import { useAssets } from "@/modules/assets/components/assets-provider";

export function TopbarSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { assets } = useAssets();
  const hits = searchApp(q, assets.filter((a) => a.kind === "stock"));

  const go = (href?: string) => {
    if (!href) return;
    setOpen(false);
    setQ("");
    router.push(href);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (hits.length) setActive((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(hits[active]?.href);
    } else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div className="relative w-full" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-transparent bg-field px-3 text-t3 transition-colors focus-within:border-bd">
        <Icon name="search" size={18} />
        <input
          type="search"
          value={q}
          placeholder="Search stocks, Circles or pages"
          autoComplete="off"
          spellCheck={false}
          aria-label="Search stocks, Circles or pages"
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          className="h-full flex-1 bg-transparent text-sm text-t1 outline-none placeholder:text-t3"
        />
      </label>
      {open && q.trim() && (
        <div role="listbox" className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-bd bg-s1 p-1.5 shadow-pop">
          {hits.length ? (
            hits.map((h, i) => (
              <button key={h.key} type="button" role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onClick={() => go(h.href)} className={cx("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition", i === active && "bg-hov")}>
                {h.symbols ? (
                  <TokenStack symbols={h.symbols} size={24} overlap="-ml-2" ring="ring-s1" />
                ) : (
                  <span className="grid size-7 place-items-center rounded-full bg-s2 text-t2">{h.icon && <Icon name={h.icon} size={16} />}</span>
                )}
                <b className="flex-1 truncate text-sm font-semibold">{h.title}</b>
                <em className="text-xs text-t3 not-italic">{h.kind}</em>
              </button>
            ))
          ) : (
            <p className="px-3 py-3 text-[13px] text-t3">Nothing matches “{q}”. Try a ticker like NVDA or a name like Tesla.</p>
          )}
        </div>
      )}
    </div>
  );
}
