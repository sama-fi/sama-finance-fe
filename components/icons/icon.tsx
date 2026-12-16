import { cx } from "@/utils/cx";
import { ICON_FILLED } from "@/components/icons/icon-filled.generated";
import { ICON_SVG, type IconName } from "@/components/icons/icon-svg.generated";

export type { IconName };
export type IconSize = 12 | 14 | 16 | 18 | 20 | 24 | 28;

const SIZE: Record<IconSize, string> = {
  12: "size-3",
  14: "size-3.5",
  16: "size-4",
  18: "size-[18px]",
  20: "size-5",
  24: "size-6",
  28: "size-7",
};

/**
 * An icon from the app's set: filled, rounded Solar glyphs where one exists, the outlined demo glyph otherwise
 * (chevrons, close, plus, check). The markup is static strings from our own build output; fill and strokes follow
 * `currentColor`, so the colour comes from the parent's text colour.
 */
export function Icon({
  name,
  size = 20,
  spin,
  className,
}: {
  name: IconName;
  size?: IconSize;
  spin?: boolean;
  className?: string;
}) {
  const filled = ICON_FILLED[name];
  return (
    <span
      className={cx(
        "inline-flex shrink-0 [&_svg]:size-full",
        !filled && "[&_:is(path,circle,rect,ellipse,line,polyline)]:stroke-current",
        SIZE[size],
        spin && "animate-spin",
        className,
      )}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: filled ?? ICON_SVG[name] }}
    />
  );
}
