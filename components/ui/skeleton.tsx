import { cx } from "@/utils/cx";

/** A grey placeholder block with a light sweep; size it with classes, e.g. `h-4 w-24`. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx("sk", className)} />;
}

/** A column of text-line placeholders; the last line is shorter. */
export function SkeletonLines({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden className={cx("flex flex-col gap-2.5", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cx("h-3.5", i === lines - 1 ? "w-3/5" : "w-full")} />
      ))}
    </div>
  );
}

/** A row with a round logo, two text lines and a value, like the asset and pair rows. */
export function SkeletonRow({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cx("flex items-center gap-3 px-2 py-3", className)}>
      <Skeleton className="size-9 shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-3 w-20" />
      </div>
      <Skeleton className="h-4 w-16" />
    </div>
  );
}

/** A list of `SkeletonRow`s inside the usual card. */
export function SkeletonList({ rows = 6, className }: { rows?: number; className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cx("rounded-[20px] border border-cardbd bg-s1 px-3 py-2", className)}
    >
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonRow key={i} />
      ))}
    </div>
  );
}

/** A table-shaped placeholder: a header strip and rows of cells. */
export function SkeletonTable({ rows = 8, className }: { rows?: number; className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cx("rounded-[20px] border border-cardbd bg-s1 px-4 py-3", className)}
    >
      <Skeleton className="mb-3 h-3 w-40" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-t border-cardbd/60 py-3.5">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-3.5 flex-1" />
          <Skeleton className="h-3.5 w-16" />
        </div>
      ))}
    </div>
  );
}

/** A page heading and subtitle placeholder. */
export function SkeletonHeading() {
  return (
    <div aria-hidden className="mb-5">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="mt-2.5 h-4 w-72 max-w-full" />
    </div>
  );
}

/** A whole-page placeholder: heading, a wide card and a list. */
export function SkeletonPage({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="mx-auto w-full max-w-250">
      <SkeletonHeading />
      <Skeleton className="mb-4 h-40 w-full rounded-[20px]" />
      <SkeletonList rows={rows} />
    </div>
  );
}
