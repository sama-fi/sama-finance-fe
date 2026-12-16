import { money } from "@/lib/format";
import type { RebalancePlan } from "@/modules/portfolio/utils/plan";

/** One honest sentence about what saving does, so the page stays quiet. Each asset's own trade sits on its card. */
export function ChangePreview({
  ok,
  plan,
  hasFunds,
}: {
  ok: boolean;
  plan: RebalancePlan;
  hasFunds: boolean;
}) {
  const sells = plan.trades.filter((t) => t.side === "sell").reduce((s, t) => s + t.usd, 0);
  const buys = plan.trades.filter((t) => t.side === "buy").reduce((s, t) => s + t.usd, 0);
  let text: string;
  if (!hasFunds) text = "No tracked tokens in this wallet yet. Your target applies as soon as you hold some.";
  else if (!ok) return null;
  else if (!plan.trades.length) text = "You already hold this mix. No trades needed.";
  else text = `Saving only stores the target. Rebalancing would sell ${money(sells)} and buy ${money(buys)}.`;
  return <p className="text-center text-[13px] text-t3">{text}</p>;
}
