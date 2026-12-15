import { tokenLabel } from "@/modules/swap/utils/quote";

/** Opacity steps of the text colour, biggest share first: one hue, so the bar reads as shares and not as a rainbow. */
const SHADES = [1, 0.72, 0.52, 0.38, 0.28, 0.2];

/** One slim bar for the whole mix, split by the share each asset is set to. Empty track until something is assigned. */
export function AllocationBar({ parts }: { parts: Array<{ symbol: string; pct: number }> }) {
  const live = parts.filter((p) => p.pct > 0).sort((a, b) => b.pct - a.pct);
  const sum = live.reduce((s, p) => s + p.pct, 0);
  const label = live.length
    ? live.map((p) => `${tokenLabel(p.symbol)} ${p.pct}%`).join(", ")
    : "Nothing assigned yet";
  return (
    <div
      role="img"
      aria-label={`Target mix: ${label}`}
      className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-s2"
    >
      {live.map((p, i) => (
        <i
          key={p.symbol}
          className="block h-full bg-t1 transition-[width] duration-300 motion-reduce:transition-none"
          style={{
            width: `${(p.pct / Math.max(sum, 100)) * 100}%`,
            opacity: SHADES[Math.min(i, SHADES.length - 1)],
          }}
        />
      ))}
    </div>
  );
}
