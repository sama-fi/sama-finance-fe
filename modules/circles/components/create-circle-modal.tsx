"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons/icon";
import { TokenLogo } from "@/components/token/token-logo";
import { Button, buttonClass } from "@/components/ui/button";
import { KeyValue } from "@/components/ui/key-value";
import { SuccessTick, TitledModal, WaitState, useDismiss } from "@/components/ui/modal";
import { useSession } from "@/components/wallet/session-context";
import { describeTxError } from "@/lib/tx-error";
import { money } from "@/lib/format";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { IDX_QUERY_KEY, useFetchCircleFee } from "@/modules/indexer/hooks/useIndexer";
import { postCircle } from "@/modules/indexer/utils/api";
import { confirm as confirmTx } from "@/modules/order/utils/build";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { TokenPicker } from "@/modules/swap/components/token-picker";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { cx } from "@/utils/cx";
import { buildCircleFeeTx, circleIdOf } from "../utils/create";

type Phase = "form" | "signing" | "saving" | "done";
type Props = { existing: Set<string>; onClose: () => void };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Pick two tokens, pay the creation fee, and become the creator of that Circle. */
export function CreateCircleModal({ onClose, ...rest }: Props) {
  const [locked, setLocked] = useState(false);
  return (
    <TitledModal title="Create a Circle" onClose={onClose} locked={locked}>
      <Body {...rest} setLocked={setLocked} />
    </TitledModal>
  );
}

function TokenSlot({ label, symbol, onClick }: { label: string; symbol: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-16 flex-1 items-center gap-3 rounded-2xl border border-bd bg-field px-3.5 text-left transition hover:border-t3 active:scale-[.98]"
    >
      {symbol ? (
        <TokenLogo symbol={symbol} size={32} />
      ) : (
        <span className="grid size-8 place-items-center rounded-full bg-s2 text-t3">
          <Icon name="plus" size={16} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <small className="block text-xs text-t3">{label}</small>
        <b className="block truncate font-semibold">{symbol ? tokenLabel(symbol) : "Choose"}</b>
      </span>
      <Icon name="chev-down" size={16} className="text-t3" />
    </button>
  );
}

function Body({ existing, setLocked }: Omit<Props, "onClose"> & { setLocked: (v: boolean) => void }) {
  const dismiss = useDismiss();
  const qc = useQueryClient();
  const { address, signAndSend } = useSession();
  const { assets, bySymbol } = useAssets();
  const { balanceOf, refresh } = usePortfolio();
  const fee = useFetchCircleFee().data;

  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [picking, setPicking] = useState<"a" | "b" | null>(null);
  const [phase, setPhase] = useState<Phase>("form");
  const [error, setError] = useState("");
  // Once the fee is paid but the record is not saved yet, retrying must not charge again.
  const [paidSig, setPaidSig] = useState("");
  const [createdId, setCreatedId] = useState("");

  const pair = a && b ? circleIdOf(a, b) : "";
  const exists = !!pair && existing.has(pair);
  const feeUsd = fee?.fee_usd ?? 1;
  const feeAsset = fee?.mint ? bySymbol[fee.symbol] : undefined;
  const enough = balanceOf(fee?.symbol ?? "USDC") >= feeUsd;
  const ready =
    !!fee?.enabled && !!feeAsset && !!address && !!a && !!b && a !== b && !exists && (enough || !!paidSig);

  const pickable = assets.filter(
    (x) => x.tradable && x.symbol !== "SOL" && x.symbol !== (picking === "a" ? b : a),
  );

  async function save(sig: string) {
    setPhase("saving");
    // The RPC node can take a moment to show a fresh payment, so the first answers may say "not found yet".
    for (let k = 0; ; k++) {
      try {
        const res = await postCircle({ a, b, sig });
        setCreatedId(res.data.id);
        qc.invalidateQueries({ queryKey: [IDX_QUERY_KEY.CIRCLES] });
        setPhase("done");
        return;
      } catch (e) {
        if (k < 3 && (e as { status?: number }).status === 404) {
          await sleep(2500);
          continue;
        }
        throw e;
      }
    }
  }

  async function submit() {
    if (!ready || !address || !fee?.treasury || !feeAsset) return;
    setError("");
    setLocked(true);
    let sig = paidSig;
    try {
      if (!sig) {
        setPhase("signing");
        const tx = await buildCircleFeeTx({
          owner: address,
          treasury: fee.treasury,
          fee: feeAsset,
          feeAmount: feeUsd,
          circleId: pair,
        });
        sig = await signAndSend(tx);
        await confirmTx(sig);
        setPaidSig(sig);
        refresh();
      }
      await save(sig);
    } catch (e) {
      // After the fee is paid, the failure is the save step, whose message is already plain; before that it is a wallet or chain error.
      setError(sig ? (e as Error).message : describeTxError(e));
      setPhase("form");
    } finally {
      setLocked(false);
    }
  }

  if (phase === "signing")
    return <WaitState title="Confirm in your wallet…" hint={`Paying the ${money(feeUsd)} creation fee`} />;
  if (phase === "saving")
    return <WaitState title="Creating your Circle…" hint="The fee is paid. Recording the Circle." />;
  if (phase === "done") {
    return (
      <div className="flex flex-col items-center gap-3 pt-4 text-center">
        <SuccessTick />
        <b className="text-lg">
          {tokenLabel(a)} ↔ {tokenLabel(b)} is yours
        </b>
        <p className="text-t2">You created this Circle. It shows your wallet as its creator.</p>
        <Link
          href={`/circles/${createdId}`}
          onClick={dismiss}
          className={cx(buttonClass({ variant: "primary", wide: true }), "mt-2")}
        >
          Open Circle
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className="mb-3.5 text-sm text-t2">
        Open a Circle for a pair of tokens nobody has started yet. You pay a one-time fee and your wallet is
        shown as its creator.
      </p>
      <div className="flex items-center gap-2">
        <TokenSlot label="First token" symbol={a} onClick={() => setPicking("a")} />
        <span className="text-t3">
          <Icon name="swap" size={18} />
        </span>
        <TokenSlot label="Second token" symbol={b} onClick={() => setPicking("b")} />
      </div>

      <div className="my-3.5">
        <KeyValue label="Creation fee">
          {money(feeUsd)} {fee?.symbol ?? "USDC"}
        </KeyValue>
        <KeyValue label="You become">The creator</KeyValue>
        <KeyValue label="Your balance">
          {money(balanceOf(fee?.symbol ?? "USDC"))} {fee?.symbol ?? "USDC"}
        </KeyValue>
      </div>

      {exists && (
        <p className="mb-3 text-center text-[13px] text-neg">
          This Circle already exists.{" "}
          <Link href={`/circles/${pair}`} onClick={dismiss} className="underline">
            Open it
          </Link>
        </p>
      )}
      {!address && (
        <p className="mb-3 text-center text-[13px] text-t2">Connect a wallet to create a Circle.</p>
      )}
      {fee && !fee.enabled && (
        <p className="mb-3 text-center text-[13px] text-t2">Creating Circles is not open yet.</p>
      )}
      {!!fee?.enabled && !enough && !paidSig && (
        <p className="mb-3 text-center text-[13px] text-neg">
          You need {money(feeUsd)} {fee.symbol}.{" "}
          <Link href="/faucet" onClick={dismiss} className="underline">
            Get test tokens
          </Link>
        </p>
      )}
      {error && <p className="mb-3 text-center text-[13px] text-neg">{error}</p>}
      {paidSig && (
        <p className="mb-3 text-center text-[13px] text-t2">
          Your fee is already paid. Press the button to finish; you will not be charged again.
        </p>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <Button onClick={dismiss}>Cancel</Button>
        <Button variant="primary" disabled={!ready} onClick={submit}>
          {paidSig ? "Finish creating" : `Pay ${money(feeUsd)} and create`}
        </Button>
      </div>

      {picking && (
        <TokenPicker
          title={picking === "a" ? "First token" : "Second token"}
          assets={pickable}
          current={picking === "a" ? a : b}
          balance={balanceOf}
          onPick={(s) => (picking === "a" ? setA(s) : setB(s))}
          onClose={() => setPicking(null)}
        />
      )}
    </>
  );
}
