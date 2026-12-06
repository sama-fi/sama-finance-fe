"use client";

import { useState } from "react";
import { useMatch } from "@/modules/match/components/match-provider";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { useToast } from "@/components/shell/toast-provider";
import { TokenLogo } from "@/components/token/token-logo";
import { Button } from "@/components/ui/button";
import { KeyValue } from "@/components/ui/key-value";
import { TitledModal, WaitState, useDismiss } from "@/components/ui/modal";
import { money, tokenAmountPrecise } from "@/lib/format";
import type { RebalancePlan } from "@/modules/portfolio/utils/plan";
import { PRICE_GUARD_PCT } from "@/modules/swap/constants/swap";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { submitRebalance } from "@/modules/rebalance/utils/submit-rebalance";

/** Review sheet and wallet prompt for a rebalance. One signature covers every trade. */
export function RebalanceReviewModal({ plan, onClose }: { plan: RebalancePlan; onClose: () => void }) {
  const [signing, setSigning] = useState(false);
  return (
    <TitledModal title="Review rebalance" onClose={onClose} locked={signing}>
      <Body plan={plan} signing={signing} setSigning={setSigning} />
    </TitledModal>
  );
}

function Body({ plan, signing, setSigning }: { plan: RebalancePlan; signing: boolean; setSigning: (v: boolean) => void }) {
  const { priceOf } = usePortfolio();
  const toast = useToast();
  const match = useMatch();
  const dismiss = useDismiss();

  async function sign() {
    setSigning(true);
    try {
      await submitRebalance(plan);
      match.start({ kind: "rebalance", trades: plan.trades, total: plan.total, minAfter: plan.minAfter, prices: Object.fromEntries(plan.trades.map((t) => [t.symbol, priceOf(t.symbol)])) });
      setSigning(false);
      dismiss();
    } catch (e) {
      toast.show((e as Error).message, { error: true });
      setSigning(false);
    }
  }

  if (signing) return <WaitState title="Confirm in your wallet…" hint={`Signing ${plan.trades.length} trades once`} />;

  return (
    <>
      {plan.trades.map((t) => (
        <div key={t.symbol} className="flex items-center gap-3 border-t border-bd py-2.5 first:border-0">
          <TokenLogo symbol={t.symbol} size={32} />
          <span className="flex-1">
            <b>
              {t.side === "sell" ? "Sell" : "Buy"} {tokenAmountPrecise(t.units, t.symbol)} {tokenLabel(t.symbol)}
            </b>
            <small className="block text-t3">Circle {t.circleName}</small>
          </span>
          <b className="tabular-nums">{money(t.usd)}</b>
        </div>
      ))}
      <div className="my-3.5">
        <KeyValue label="Total traded">{money(plan.total)}</KeyValue>
        <KeyValue label="Minimum value after">{money(plan.minAfter)}</KeyValue>
        <KeyValue label="Max wait">5 min, then Jupiter</KeyValue>
        <KeyValue label="Price guard">Max {PRICE_GUARD_PCT.toFixed(1)}% from the reference price</KeyValue>
      </div>
      <Button variant="primary" wide onClick={sign}>
        Sign once for {plan.trades.length} trades
      </Button>
    </>
  );
}
