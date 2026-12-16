"use client";

import { Icon } from "@/components/icons/icon";

/** Previous / next for a server-paged list. `page` starts at 0; the total comes from the server. */
export function Pager({
  page,
  size,
  total,
  onPage,
}: {
  page: number;
  size: number;
  total: number;
  onPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  const btn =
    "inline-flex h-9 items-center gap-1 rounded-full bg-s2 px-3.5 text-[13px] font-medium transition enabled:hover:bg-hov disabled:opacity-40";
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3">
      <button type="button" className={btn} disabled={page <= 0} onClick={() => onPage(page - 1)}>
        <Icon name="chev-left" size={14} />
        Newer
      </button>
      <span className="text-[13px] text-t3 tabular-nums">
        Page {page + 1} of {pages.toLocaleString("en-US")}
      </span>
      <button type="button" className={btn} disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>
        Older
        <Icon name="chev-right" size={14} />
      </button>
    </nav>
  );
}
