import { cx } from "@/utils/cx";
import { LOGO_SVG, type LogoKey } from "@/components/token/logo-svg.generated";
import LOGOS from "@/modules/assets/constants/logos.json";

/** Real token artwork from CoinGecko, keyed by the asset symbol the API lists (generated from the asset list). */
const REAL_LOGO = LOGOS as Record<string, string>;

const dataUri = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** Round token logo: the real CoinGecko artwork when the asset has one, else the bundled logo, else a grey disc. */
export function TokenLogo({
  symbol,
  size = 32,
  className,
}: {
  symbol: string;
  size?: number;
  className?: string;
}) {
  const svg = LOGO_SVG[symbol as LogoKey];
  const real = REAL_LOGO[(symbol ?? "").toUpperCase()];
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      className={cx("block shrink-0 rounded-full bg-s2 object-cover", className)}
      src={real ?? (svg ? dataUri(svg) : undefined)}
      width={size}
      height={size}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  );
}

/**
 * Overlapping logos, as in pair headers and rows. `ring` is the cut-out colour around each logo and `overlap` the
 * negative margin that pulls each one over the last.
 */
export function TokenStack({
  symbols,
  size = 32,
  overlap = "-ml-2.5",
  ring = "ring-bg",
  className,
}: {
  symbols: string[];
  size?: number;
  overlap?: string;
  ring?: string;
  className?: string;
}) {
  return (
    <span className={cx("flex shrink-0", className)}>
      {symbols.map((s, i) => (
        <TokenLogo
          key={`${s}-${i}`}
          symbol={s}
          size={size}
          className={cx("ring-2", ring, i > 0 && overlap)}
        />
      ))}
    </span>
  );
}
