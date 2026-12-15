"use client";

/** For a list that is already in the browser (it is small): draw a slice and let the person reveal more. */
export function ShowMore({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  if (shown >= total) return null;
  return (
    <div className="mt-4 flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={onMore}
        className="inline-flex h-10 items-center rounded-full bg-s2 px-5 text-sm font-medium transition hover:bg-hov"
      >
        Show more
      </button>
      <small className="text-xs text-t3 tabular-nums">
        {shown.toLocaleString("en-US")} of {total.toLocaleString("en-US")}
      </small>
    </div>
  );
}
