import { FreeFee } from "@/components/brand/free-fee";
import { Collapse } from "@/components/ui/collapse";
import { DetailRow } from "@/components/ui/detail-row";
import { Flash } from "@/components/ui/flash";
import { tokenAmountPrecise } from "@/lib/format";
import { poolFeePct, tokenLabel } from "@/modules/swap/utils/quote";
import type { Quote } from "@/modules/swap/types/swap";

export function SwapDetails({ quote, open }: { quote: Quote; open: boolean }) {
  return (
    <Collapse open={open}>
      <DetailRow label="Minimum received">
        <Flash>
          {quote.minReceive > 0
            ? `${tokenAmountPrecise(quote.minReceive, quote.to)} ${tokenLabel(quote.to)}`
            : "–"}
        </Flash>
      </DetailRow>
      <DetailRow label="SAMA fee">
        <span title="Struck through: what the same swap would pay in fees on SAMA's benchmark Meteora pools. SAMA charges none.">
          <FreeFee was={`${poolFeePct(quote.from, quote.to)}%`} />
        </span>
      </DetailRow>
      <DetailRow label="Reference price">CoinGecko</DetailRow>
    </Collapse>
  );
}
