import { cx } from "@/utils/cx";

// A fixed, hand-shaped wave so the placeholder never jumps between renders.
const WAVE =
  "M0 62 C 30 58, 50 70, 80 60 S 130 38, 160 46 S 210 74, 245 58 S 300 30, 335 40 S 390 70, 430 52 S 490 28, 520 36 S 570 56, 600 44";

/** Placeholder shown while chart data loads: a grey line that pulses over faint grid lines, like Uniswap's. */
export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading chart"
      className={cx("relative h-full w-full overflow-hidden", className)}
    >
      <svg viewBox="0 0 600 100" preserveAspectRatio="none" className="size-full text-t3">
        {[25, 50, 75].map((y) => (
          <line
            key={y}
            x1="0"
            x2="600"
            y1={y}
            y2={y}
            stroke="currentColor"
            strokeOpacity=".12"
            strokeDasharray="2 5"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path
          d={WAVE}
          fill="none"
          stroke="currentColor"
          strokeOpacity=".5"
          strokeWidth="2.5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          className="sk-line"
        />
      </svg>
    </div>
  );
}
