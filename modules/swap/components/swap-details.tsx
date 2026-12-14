import { FreeFee } from "@/components/brand/free-fee";
import { Collapse } from "@/components/ui/collapse";
import { DetailRow } from "@/components/ui/detail-row";
import { Flash } from "@/components/ui/flash";
import { tokenAmountPrecise } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import type { Quote } from "@/modules/swap/types/swap";

export function SwapDetails({ quote, open }: { quote: Quote; open: boolean }) {
  return (
    <Collapse open={open}>
      <DetailRow label="Minimum received">
        <Flash>{quote.minReceive > 0 ? `${tokenAmountPrecise(quote.minReceive, quote.to)} ${tokenLabel(quote.to)}` : "–"}</Flash>
      </DetailRow>
      <DetailRow label="SAMA fee">
        <FreeFee />
      </DetailRow>
      <DetailRow label="Reference price">CoinGecko</DetailRow>
    </Collapse>
  );
}
