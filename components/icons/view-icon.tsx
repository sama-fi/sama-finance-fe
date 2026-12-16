import { cx } from "@/utils/cx";

export type ViewKind = "list" | "cards";

/** The two layout glyphs for a list/cards switch: rounded bars for the list, a 2×2 grid of tiles for the cards. Colour follows the parent's text. */
export function ViewIcon({ kind, className }: { kind: ViewKind; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={cx("size-[18px]", className)}>
      {kind === "list" ? (
        <>
          <rect x="3" y="4.5" width="18" height="3.5" rx="1.75" />
          <rect x="3" y="10.25" width="18" height="3.5" rx="1.75" />
          <rect x="3" y="16" width="18" height="3.5" rx="1.75" />
        </>
      ) : (
        <>
          <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2.25" />
          <rect x="13" y="3.5" width="7.5" height="7.5" rx="2.25" />
          <rect x="3.5" y="13" width="7.5" height="7.5" rx="2.25" />
          <rect x="13" y="13" width="7.5" height="7.5" rx="2.25" />
        </>
      )}
    </svg>
  );
}
