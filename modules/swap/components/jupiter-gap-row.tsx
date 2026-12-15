"use client";

import { KeyValue } from "@/components/ui/key-value";
import { VenueLogo } from "@/components/venue/venue-logo";
import { money } from "@/lib/format";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { useGapSnapshot } from "@/modules/swap/hooks/use-gap-snapshot";
import { gapFor } from "@/modules/swap/utils/gapmon";

/**
 * What the same swap costs on Jupiter, from the Gap Monitor: real Jupiter quotes taken against the CoinGecko reference price.
 * It is a measurement, not a promise about this order, so it says when it was taken and shows nothing when the pair was not measured.
 */
export function JupiterGapRow({ from, to, units }: { from: string; to: string; units: number }) {
  const snap = useGapSnapshot();
  const { priceOf } = useAssets();
  if (!snap) return null;
  const usd = units * priceOf(from);
  const gap = usd > 0 ? gapFor(snap, from, to, usd) : null;
  const day = new Date(snap.fetched_at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return (
    <KeyValue label="Jupiter cost on this pair">
      <span className="inline-flex items-center gap-1.5">
        <VenueLogo venue="jupiter" size={16} />
        {gap
          ? gap.bps > 0
            ? `${gap.bps.toFixed(0)} bps, about ${money((usd * gap.bps) / 1e4)} · measured ${day}`
            : `No extra cost: Jupiter quoted ${Math.abs(gap.bps).toFixed(0)} bps better than the reference · measured ${day}`
          : "Not measured for this pair"}
      </span>
    </KeyValue>
  );
}
