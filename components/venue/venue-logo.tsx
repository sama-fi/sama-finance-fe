import { cx } from "@/utils/cx";

export type VenueKey = "jupiter" | "meteora";
const SRC: Record<VenueKey, string> = { jupiter: "/venues/jupiter.webp", meteora: "/venues/meteora.webp" };
export const VENUE_NAME: Record<VenueKey, string> = { jupiter: "Jupiter", meteora: "Meteora" };

/** The real Jupiter or Meteora mark (the logos each project publishes for its own token), round like the token logos. */
export function VenueLogo({
  venue,
  size = 20,
  className,
}: {
  venue: VenueKey;
  size?: number;
  className?: string;
}) {
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      className={cx("block shrink-0 rounded-full object-cover", className)}
      src={SRC[venue]}
      width={size}
      height={size}
      alt={`${VENUE_NAME[venue]} logo`}
    />
  );
}

/** Logo and name in one pill, for places that say where a swap is filled. */
export function VenueBadge({ venue, className }: { venue: VenueKey; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex h-7 items-center gap-1.5 rounded-full bg-s2 pr-2.5 pl-1 text-[13px] font-semibold",
        className,
      )}
    >
      <VenueLogo venue={venue} size={20} />
      {VENUE_NAME[venue]}
    </span>
  );
}
