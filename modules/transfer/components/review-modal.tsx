"use client";

import { useState } from "react";
import { useToast } from "@/components/shell/toast-provider";
import { TokenLogo } from "@/components/token/token-logo";
import { Button } from "@/components/ui/button";
import { KeyValue } from "@/components/ui/key-value";
import { DoneState, TitledModal, WaitState, useDismiss } from "@/components/ui/modal";
import { env } from "@/lib/env";
import { money, shortAddress, tokenAmountPrecise } from "@/lib/format";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { NETWORK_FEE_USD } from "@/modules/transfer/constants/transfer";
import type { TransferMode } from "@/modules/transfer/types/transfer";

type Props = { mode: TransferMode; to: string; symbol: string; amount: number; usd: number; onClose: (sent: boolean) => void };
type Phase = "review" | "signing" | "done";

/** Review sheet, wallet prompt and receipt for one transfer. */
export function ReviewModal({ onClose, ...props }: Props) {
  const [phase, setPhase] = useState<Phase>("review");
  return (
    <TitledModal title={"Review send"} onClose={() => onClose(phase === "done")} locked={phase === "signing"}>
      <Body {...props} phase={phase} setPhase={setPhase} />
    </TitledModal>
  );
}

function Body({ to, symbol, amount, usd, phase, setPhase }: Omit<Props, "onClose"> & { phase: Phase; setPhase: (p: Phase) => void }) {
  const toast = useToast();
  const dismiss = useDismiss();

  function confirm() {
    toast.show("Sending is not connected to the chain yet.");
  }

  if (phase === "signing") return <WaitState title="Confirm in your wallet…" hint={`Signing ${tokenAmountPrecise(amount, symbol)} ${tokenLabel(symbol)}`} />;
  if (phase === "done") return <DoneState title={"Sent"} hint={`${tokenAmountPrecise(amount, symbol)} ${tokenLabel(symbol)} to ${shortAddress(to, 6, 6)}`} action="Done" />;

  return (
    <>
      <div className="flex flex-col items-center rounded-[20px] bg-field px-4 py-5 text-center">
        <TokenLogo symbol={symbol} size={44} />
        <b className="mt-3 text-[30px] leading-none font-semibold tracking-tight tabular-nums">
          {tokenAmountPrecise(amount, symbol)} {tokenLabel(symbol)}
        </b>
        <span className="mt-1.5 text-sm text-t2">≈ {money(usd)}</span>
      </div>
      <div className="my-3.5">
        <KeyValue label="To">
          <span className="font-mono text-sm break-all">{shortAddress(to, 8, 8)}</span>
        </KeyValue>
        <KeyValue label="Network">Solana</KeyValue>
        <KeyValue label="Network fee">≈ {money(NETWORK_FEE_USD, 3)}</KeyValue>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Button onClick={dismiss}>Cancel</Button>
        <Button variant="primary" onClick={confirm}>
          Confirm
        </Button>
      </div>
    </>
  );
}
