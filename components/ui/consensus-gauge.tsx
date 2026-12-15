import { cx } from "@/utils/cx";

/** Strong sell to strong buy. The colours carry a fixed meaning (red to green), so they stay the same in every theme. */
const SCALE = ["#fb7185", "#fb923c", "#fbbf24", "#a3e635", "#34d399"] as const;
const NAMES = ["Strong sell", "Sell", "Hold", "Buy", "Strong buy"] as const;

const polar = (cx0: number, cy0: number, r: number, deg: number) => ({
  x: cx0 + r * Math.cos((deg * Math.PI) / 180),
  y: cy0 - r * Math.sin((deg * Math.PI) / 180),
});

type Props = {
  /** Where the consensus sits, from 1 (strong sell) to 5 (strong buy). */
  value: number;
  /** How many opinions fall in each step, in order: strong sell, sell, hold, buy, strong buy. */
  counts: [number, number, number, number, number];
  className?: string;
};

/**
 * A half-circle gauge for a consensus: five arcs with round ends, a needle from the hub, the verdict under it, and the
 * count for each step in a row below.
 */
export function ConsensusGauge({ value, counts, className }: Props) {
  const v = Math.min(5, Math.max(1, value));
  const step = Math.min(4, Math.max(0, Math.round(v) - 1));
  const cx0 = 120,
    cy0 = 116,
    r = 84;
  const arcs = SCALE.map((color, i) => {
    // Each arc is 36 degrees wide, pulled in 7 degrees at both ends so the round caps leave a clear gap.
    const a = polar(cx0, cy0, r, 180 - 36 * i - 7);
    const b = polar(cx0, cy0, r, 180 - 36 * (i + 1) + 7);
    return {
      color,
      d: `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${r} ${r} 0 0 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`,
    };
  });
  const tip = polar(cx0, cy0, 70, 180 - 180 * ((v - 1) / 4));
  return (
    <figure
      className={cx("w-full max-w-[300px]", className)}
      aria-label={`Consensus: ${NAMES[step]}, ${v.toFixed(1)} on a scale of 1 to 5`}
    >
      <svg viewBox="0 0 240 124" className="w-full" aria-hidden="true">
        {arcs.map((a) => (
          <path key={a.color} d={a.d} fill="none" stroke={a.color} strokeWidth={11} strokeLinecap="round" />
        ))}
        <line
          x1={cx0}
          y1={cy0}
          x2={tip.x}
          y2={tip.y}
          className="stroke-t1"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <circle cx={cx0} cy={cy0} r={6} className="fill-t1" />
      </svg>
      <div className="-mt-2 grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <span className="text-[13px] leading-tight text-t3">
          Strong
          <br />
          sell
        </span>
        <b className="text-xl leading-none font-semibold" style={{ color: SCALE[step] }}>
          {NAMES[step]}
        </b>
        <span className="text-right text-[13px] leading-tight text-t3">
          Strong
          <br />
          buy
        </span>
      </div>
      <figcaption className="mt-3.5 flex flex-wrap justify-center gap-x-3.5 gap-y-1 text-xs text-t3 tabular-nums">
        {([4, 3, 2, 1, 0] as const).map((i) => (
          <span key={i}>
            <b className="font-medium text-t2">{counts[i]}</b> {NAMES[i]}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
