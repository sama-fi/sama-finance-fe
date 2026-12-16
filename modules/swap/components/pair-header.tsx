import { Badge, type Tone } from "@/components/ui/badge";
import { PillLink, TitleRow } from "@/modules/trade/components/trade-layout";
import { tokenLabel } from "@/modules/swap/utils/quote";
import type { PairStats, PairStatus } from "@/modules/swap/types/swap";

const STATUS_LABEL: Record<PairStatus, string> = {
  busy: "Busy",
  steady: "Steady",
  quiet: "Quiet",
  none: "New",
};

/** Title block of the live column: both logos, pair name with its activity badge, and one line about the pair. */
export function PairHeader({ from, to, pair }: { from: string; to: string; pair: PairStats }) {
  return (
    <TitleRow
      symbols={[from, to]}
      title={`${tokenLabel(from)} ↔ ${tokenLabel(to)}`}
      badge={
        <Badge tone={(pair.status === "none" ? "quiet" : pair.status) as Tone}>
          {STATUS_LABEL[pair.status]}
        </Badge>
      }
      action={<PillLink href="/circles">Open Circle</PillLink>}
    >
      {pair.status === "none"
        ? "Orders for this pair are matched when the round closes."
        : `${pair.people} people in this Circle right now. Orders are matched together when the round closes.`}
    </TitleRow>
  );
}
