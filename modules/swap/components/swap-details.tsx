import { Collapse } from "@/components/ui/collapse";
import { DetailRow } from "@/components/ui/detail-row";
import { Flash } from "@/components/ui/flash";
import { MatchBar } from "@/components/ui/match-bar";
import { env } from "@/lib/env";
import { clockTime, money, tokenAmountPrecise } from "@/lib/format";
import { BATCH_MINUTES } from "@/modules/swap/constants/swap";
import { FEE_RATE, tokenLabel } from "@/modules/swap/utils/quote";
import type { Quote } from "@/modules/swap/types/swap";

/** Collapsible breakdown under the rate line: minimum, likely match, saving, fee, wait, price source. */
export function SwapDetails({ quote, open, now }: { quote: Quote; open: boolean; now: number }) {
  const ready = quote.sell > 0 && quote.from !== quote.to;
  const match = ready ? (quote.pair.status === "none" ? "Up to 20%" : `${quote.matchLowPct}–${quote.matchHighPct}%`) : "–";
  return (
    <Collapse open={open}>
      <DetailRow label="Minimum received">
        <Flash>{ready ? `${tokenAmountPrecise(quote.minReceive, quote.to)} ${tokenLabel(quote.to)}` : "–"}</Flash>
      </DetailRow>
      <DetailRow label="Likely matched in SAMA">
        <Flash>{match}</Flash>
      </DetailRow>
      <MatchBar className="mx-1.5 mt-0.5 mb-2" matched={ready ? quote.matchMid * 100 : 0} jupiter={ready ? 100 - quote.matchMid * 100 : 0} />
      <DetailRow label="Any rest routes via">Jupiter</DetailRow>
      <DetailRow label="Expected saving vs Jupiter" good>
        <Flash good>{ready ? `about ${money(quote.savedUsd)}` : "–"}</Flash>
      </DetailRow>
      <DetailRow label="SAMA fee">
        <Flash>{ready ? `${(FEE_RATE * 100).toFixed(2)}%  ·  ${money(quote.feeUsd)}` : `${(FEE_RATE * 100).toFixed(2)}%`}</Flash>
      </DetailRow>
      <DetailRow label="Longest wait">{BATCH_MINUTES} min</DetailRow>
      <DetailRow label="Reference price">
        CoinGecko · {clockTime(now)}
      </DetailRow>
    </Collapse>
  );
}
