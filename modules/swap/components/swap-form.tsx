"use client";

import { useState } from "react";
import { JobCta, useJob } from "@/modules/match/components/job-cta";
import { Cta, Note, type CtaTone } from "@/modules/trade/components/cta";
import { PaneTabs } from "@/modules/trade/components/pane-tabs";
import { DetailsToggle } from "@/components/ui/detail-row";
import { useSession } from "@/components/wallet/session-context";
import { compactAmount, money, nf, tokenAmountPrecise } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import type { Asset, Quote, SwapMode } from "@/modules/swap/types/swap";
import { AmountBox, FlipButton } from "@/modules/swap/components/amount-box";
import { SwapDetails } from "@/modules/swap/components/swap-details";
import { TokenPicker } from "@/modules/swap/components/token-picker";
import { describeTxError } from "@/lib/tx-error";
import { useToast } from "@/components/shell/toast-provider";
import { Spinner } from "@/components/ui/spinner";
import { signingStore, useSigning } from "@/modules/match/utils/signing";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { requestSearch, useCircleSearch } from "@/modules/circles/components/search-provider";
import { useMatch } from "@/modules/match/components/match-provider";
import { submitOrder } from "@/modules/swap/utils/submit-order";

type Side = "from" | "to";

type Props = {
  assets: Asset[];
  quote: Quote;
  balance: (symbol: string) => number;
  /** Text in the "sell" field and the "receive" field, already formatted for editing. */
  sellText: string;
  receiveText: string;
  detailsOpen: boolean;
  onToggleDetails: () => void;
  liveColumnHidden: boolean;
  onToggleLiveColumn: () => void;
  onEdit: (mode: SwapMode, value: string) => void;
  onMax: () => void;
  onFlip: () => void;
  onPickToken: (side: Side, symbol: string) => void;
};

const priceOf = (assets: Asset[], symbol: string): number =>
  assets.find((a) => a.symbol === symbol)?.price ?? 0;

/** The order pane: sell box, receive box, rate, details, and the one call to action. */
export function SwapForm({
  assets,
  quote,
  balance,
  sellText,
  receiveText,
  detailsOpen,
  onToggleDetails,
  liveColumnHidden,
  onToggleLiveColumn,
  onEdit,
  onMax,
  onFlip,
  onPickToken,
}: Props) {
  const { ready, address, signIn, signAndSend } = useSession();
  const toast = useToast();
  const match = useMatch();
  const { search } = useCircleSearch();
  const { bySymbol } = useAssets();
  const job = useJob("swap");
  const [picker, setPicker] = useState<Side | null>(null);
  const { mine: signing, other: otherSigning, status } = useSigning("swap");
  const [inverted, setInverted] = useState(false);

  const { from, to } = quote;
  const overBalance = quote.error.startsWith("Not enough");
  const rateText = inverted
    ? `1 ${tokenLabel(to)} = ${compactAmount(1 / quote.rate)} ${tokenLabel(from)}`
    : `1 ${tokenLabel(from)} = ${compactAmount(quote.rate)} ${tokenLabel(to)}`;
  const connected = ready && !!address;
  const matching = !!match.run && (!match.result || match.routing);

  async function sign() {
    if (signingStore.get() || matching || !address) return;
    signingStore.set({ kind: "swap", status: "Confirm in your wallet…" });
    try {
      const placed = await submitOrder(quote, {
        address,
        signAndSend,
        bySymbol,
        onStatus: (text) => signingStore.set({ kind: "swap", status: text }),
      });
      if (search?.match && placed.from === search.from && placed.to === search.to && !placed.matcherPending) {
        await requestSearch(
          {
            action: "submitted",
            token: search.token,
            matchId: search.match.id,
            closesAt: placed.closesAtSec * 1000,
          },
          1500,
        ).catch(() => undefined);
      }
      match.start(
        {
          kind: "swap",
          from: quote.from,
          to: quote.to,
          amount: quote.sell,
          minReceive: quote.minReceive,
          rate: quote.rate,
          priceTo: quote.usd / (quote.sell * quote.rate) || 0,
          circleName: `${quote.from} · ${quote.to}`,
          circleId: [quote.from, quote.to].sort().join("-").toLowerCase(),
          submissionNotice: placed.matcherPending
            ? "Solana confirmed the order. Tracking it while the matcher status is unknown."
            : undefined,
        },
        { placed: [placed] },
      );
    } catch (e) {
      toast.show(describeTxError(e), { error: true });
    } finally {
      signingStore.set(null);
    }
  }

  const cta: { label: string; tone: CtaTone; disabled: boolean; onClick?: () => void } = !connected
    ? { label: ready ? "Connect wallet" : "Loading…", tone: "primary", disabled: !ready, onClick: signIn }
    : quote.error
      ? { label: quote.error, tone: overBalance ? "bad" : "off", disabled: true }
      : { label: "Swap", tone: "primary", disabled: false, onClick: sign };

  const note = !connected ? (
    "Connect a Solana wallet to swap."
  ) : !quote.error ? (
    `Step 1: one signature sends your order to SAMA matching. A full match pays at least ${compactAmount(quote.minReceive)} ${tokenLabel(to)}. Step 2: whatever is not matched stays in your wallet, and you can swap it in the Meteora pool with a separate signature.`
  ) : overBalance ? (
    <>
      You have {tokenAmountPrecise(balance(from), from)} {tokenLabel(from)}.{" "}
      <button type="button" onClick={onMax}>
        Use max
      </button>
    </>
  ) : from === to ? (
    "Pick two different tokens."
  ) : quote.error === "Enter an amount" ? (
    "Type an amount or tap Max."
  ) : null;

  return (
    <>
      <PaneTabs current="swap" columnHidden={liveColumnHidden} onToggleColumn={onToggleLiveColumn} />

      <AmountBox
        title="You sell"
        symbol={from}
        balance={balance(from)}
        value={sellText}
        onChange={(v) => onEdit("in", v)}
        onPickToken={() => setPicker("from")}
        onMax={onMax}
        invalid={overBalance}
        inputLabel="Amount to sell"
        hint={quote.sell > 0 ? money(quote.usd) : ""}
      />
      <AmountBox
        receive
        title="You receive"
        symbol={to}
        balance={balance(to)}
        value={receiveText}
        onChange={(v) => onEdit("out", v)}
        onPickToken={() => setPicker("to")}
        inputLabel="Amount to receive"
        hint={quote.receive > 0 ? `≈ ${money(quote.receive * priceOf(assets, to))} · estimate` : ""}
      >
        <FlipButton onClick={onFlip} />
      </AmountBox>

      <div className="flex items-center justify-between gap-2.5 px-1.5 pt-4 pb-1.5 text-sm font-medium">
        {quote.rate > 0 ? (
          <button type="button" onClick={() => setInverted((v) => !v)}>
            {rateText}
          </button>
        ) : (
          <span>Reference price unavailable</span>
        )}
        <DetailsToggle open={detailsOpen} onToggle={onToggleDetails} />
      </div>
      <SwapDetails quote={quote} open={detailsOpen} />

      {job ? (
        <JobCta job={job} />
      ) : (
        <>
          <Cta
            tone={signing ? "busy" : cta.tone}
            disabled={cta.disabled || signing || otherSigning || matching}
            aria-busy={signing}
            onClick={cta.onClick}
          >
            {signing ? (
              <>
                <Spinner />
                {status || "Working…"}
              </>
            ) : matching ? (
              "Rebalance in progress"
            ) : (
              cta.label
            )}
          </Cta>
          {note && <Note>{note}</Note>}
        </>
      )}

      {picker && (
        <TokenPicker
          title={picker === "from" ? "You pay with" : "You get"}
          assets={assets}
          current={picker === "from" ? from : to}
          balance={balance}
          onClose={() => setPicker(null)}
          onPick={(symbol) => onPickToken(picker, symbol)}
        />
      )}
    </>
  );
}
