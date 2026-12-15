"use client";

import { animate } from "motion/react";
import type { AnimationPlaybackControls } from "motion/react";
import Link from "next/link";
import { useRef } from "react";
import { TokenLogo } from "@/components/token/token-logo";
import { compactMoney, pct } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import type { Stock } from "../types/market";
import { cx } from "@/utils/cx";

function Tile({ s }: { s: Stock }) {
  const symbol = s.symbol;
  return (
    <Link
      href={`/markets/${symbol}`}
      draggable={false}
      aria-label={s.name}
      className="group flex w-33 shrink-0 flex-col items-center gap-2.5 rounded-[28px] p-1.5 text-center transition hover:bg-hov"
    >
      <TokenLogo symbol={symbol} size={132} className="rounded-[28px]" />
      <span className="flex items-center gap-2 text-sm">
        <b className="font-semibold">{tokenLabel(symbol)}</b>
        <span className={cx("font-medium tabular-nums", s.change24h >= 0 ? "text-pos" : "text-neg")}>
          {pct(s.change24h)}
        </span>
      </span>
      <small className="-mt-1.5 text-xs text-t3">
        {s.fills24h == null ? "–" : compactMoney(s.matched24h)} matched
      </small>
    </Link>
  );
}

/**
 * Trending stocks drifting left in a loop. The set is drawn twice so shifting by half its width is seamless;
 * hovering or focusing pauses it. Reduced-motion users get a static, scrollable row.
 */
export function TrendingCarousel({ stocks }: { stocks: Stock[] }) {
  const controls = useRef<AnimationPlaybackControls | null>(null);

  // Starts the drift when the track mounts; the returned function stops it again.
  const track = (el: HTMLDivElement | null) => {
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    controls.current = animate(
      el,
      { x: ["0%", "-50%"] },
      { duration: stocks.length * 6, ease: "linear", repeat: Infinity },
    );
    return () => controls.current?.stop();
  };

  return (
    <div
      className="relative overflow-x-auto [scrollbar-width:none] motion-safe:overflow-hidden phone:-mx-4 [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)]"
      onPointerEnter={() => controls.current?.pause()}
      onPointerLeave={() => controls.current?.play()}
      onFocus={() => controls.current?.pause()}
      onBlur={() => controls.current?.play()}
    >
      <div ref={track} className="flex w-max gap-4">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex gap-4" aria-hidden={copy === 1 || undefined}>
            {stocks.map((s) => (
              <Tile key={s.symbol} s={s} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
