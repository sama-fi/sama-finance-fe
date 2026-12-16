"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons/icon";
import { TokenLogo } from "@/components/token/token-logo";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useSession } from "@/components/wallet/session-context";
import { maxAmount, money, shortAddress, tokenAmountPrecise } from "@/lib/format";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { sanitizeAmount } from "@/modules/swap/components/amount-box";
import { TokenPicker } from "@/modules/swap/components/token-picker";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { ReviewModal } from "@/modules/transfer/components/review-modal";
import { NETWORK_FEE_USD } from "@/modules/transfer/constants/transfer";
import type { TransferMode } from "@/modules/transfer/types/transfer";
import { SOL_RESERVE } from "@/modules/transfer/utils/build";
import { isSolanaAddress } from "@/modules/transfer/utils/address";
import { cx } from "@/utils/cx";

const COPY = { title: "Send", sub: "Send tokens to any Solana address.", to: "To", cta: "Review" };

/** Send and Withdraw share one form: recipient, asset, amount, fee, then a review sheet that signs. */
export function TransferForm({ mode = "send" }: { mode?: TransferMode }) {
  const copy = COPY;
  const router = useRouter();
  const { address: own, ready, signIn } = useSession();
  const { balanceOf, priceOf, activities } = usePortfolio();

  const { assets } = useAssets();
  const held = assets.filter((a) => balanceOf(a.symbol) > 0);
  const [to, setTo] = useState("");
  const [symbol, setSymbol] = useState(held[0]?.symbol ?? "USDC");
  const [amount, setAmount] = useState("");
  const [picking, setPicking] = useState(false);
  const [reviewing, setReviewing] = useState(false);

  if (!ready || !own) {
    return (
      <Card className="mx-auto my-10 max-w-130">
        <EmptyState
          icon="wallet"
          title="Connect a wallet"
          action={
            <button
              type="button"
              onClick={signIn}
              disabled={!ready}
              className={buttonClass({ variant: "primary" })}
            >
              {ready ? "Connect wallet" : "Loading…"}
            </button>
          }
        >
          Connect to send tokens.
        </EmptyState>
      </Card>
    );
  }

  const balance = balanceOf(symbol);
  const value = Number(amount) || 0;
  const usd = value * priceOf(symbol);
  const recipient = to.trim();
  const recents = [
    ...new Set(
      activities.flatMap((a) => (a.kind === "withdraw" && isSolanaAddress(a.address) ? [a.address] : [])),
    ),
  ].slice(0, 3);

  const addressError =
    recipient === ""
      ? ""
      : recipient === own
        ? "That is your own wallet."
        : !isSolanaAddress(recipient)
          ? "Enter a valid Solana address."
          : "";
  const problem =
    recipient === "" || addressError
      ? "Enter an address"
      : value <= 0
        ? "Enter an amount"
        : value > balance
          ? "Not enough balance"
          : symbol === "SOL" && value > balance - SOL_RESERVE
            ? "Keep a little SOL for fees"
            : "";

  async function paste() {
    try {
      setTo((await navigator.clipboard.readText()).trim());
    } catch {
      /* Clipboard access can be denied; the person can still type the address. */
    }
  }

  return (
    <div className="mx-auto w-full max-w-120 phone:pt-1">
      <h1 className="text-[26px] font-semibold tracking-tight">{copy.title}</h1>
      <p className="mt-1 mb-5 text-sm text-t2">{copy.sub}</p>

      <div className="mb-1.5 flex items-center justify-between text-sm text-t2">
        <span>{copy.to}</span>
        <span className="font-mono text-xs text-t3">From {shortAddress(own)}</span>
      </div>
      <label
        className={cx(
          "flex items-center gap-2 rounded-2xl border bg-s1 px-4 py-3 transition-colors focus-within:border-bd",
          addressError ? "border-neg" : "border-cardbd",
        )}
      >
        <input
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder="Solana address"
          aria-label={copy.to}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          className="min-w-0 flex-1 bg-transparent font-mono text-[15px] outline-none placeholder:font-sans placeholder:text-t3"
        />
        {to ? (
          <button
            type="button"
            aria-label="Clear address"
            onClick={() => setTo("")}
            className="grid size-7 place-items-center rounded-full bg-s2 text-t2"
          >
            <Icon name="close" size={14} />
          </button>
        ) : (
          <button type="button" onClick={paste} className="rounded-full bg-s2 px-3 py-1 text-sm font-medium">
            Paste
          </button>
        )}
      </label>
      {addressError && <p className="mt-1.5 text-[13px] text-neg">{addressError}</p>}
      {!to && recents.length > 0 && (
        <div className="mt-3">
          <div className="mb-1 text-xs text-t3">Recent</div>
          {recents.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setTo(r)}
              className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-hov"
            >
              <span className="grid size-9 place-items-center rounded-full bg-s2 text-t2">
                <Icon name="clock" size={16} />
              </span>
              <span className="font-mono text-sm">{shortAddress(r, 6, 6)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 mb-1.5 text-sm text-t2">Asset</div>
      <button
        type="button"
        onClick={() => setPicking(true)}
        className="flex w-full items-center gap-3 rounded-2xl border border-cardbd bg-s1 px-4 py-3 text-left transition active:scale-[.99]"
      >
        <TokenLogo symbol={symbol} size={36} />
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <b className="font-semibold">{tokenLabel(symbol)}</b>
          <small className="text-[13px] text-t2">Balance {tokenAmountPrecise(balance, symbol)}</small>
        </span>
        <Icon name="chev-down" size={16} className="text-t2" />
      </button>

      <div className="mt-5 rounded-[20px] border border-cardbd bg-s1 px-5 py-5 text-center focus-within:border-bd">
        <input
          value={amount}
          onChange={(e) => setAmount(sanitizeAmount(e.target.value))}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          aria-label="Amount"
          className={cx(
            "w-full bg-transparent text-center text-[44px] leading-[1.1] font-semibold tracking-[-.02em] tabular-nums outline-none placeholder:text-t3/55",
            value > balance ? "text-neg" : "text-t1",
          )}
        />
        <div className="mt-1 text-sm text-t2">≈ {money(usd)}</div>
        <button
          type="button"
          onClick={() =>
            setAmount(maxAmount(symbol === "SOL" ? Math.max(0, balance - SOL_RESERVE) : balance))
          }
          className="mt-3 rounded-full bg-s2 px-4 py-1.5 text-sm font-medium transition active:scale-95"
        >
          Max
        </button>
      </div>

      <div className="mt-4 rounded-2xl bg-s1 px-4 py-1 text-sm">
        <div className="flex justify-between py-2.5">
          <span className="text-t2">Network</span>
          <span className="font-medium">Solana</span>
        </div>
        <div className="flex justify-between border-t border-bd py-2.5">
          <span className="text-t2">Network fee</span>
          <span className="font-medium tabular-nums">≈ {money(NETWORK_FEE_USD, 3)}</span>
        </div>
      </div>

      <Button variant="primary" wide className="mt-5" disabled={!!problem} onClick={() => setReviewing(true)}>
        {problem || copy.cta}
      </Button>

      {picking && (
        <TokenPicker
          title="Select asset"
          assets={held}
          current={symbol}
          balance={balanceOf}
          onPick={(s) => {
            setSymbol(s);
            setAmount("");
          }}
          onClose={() => setPicking(false)}
        />
      )}
      {reviewing && (
        <ReviewModal
          mode={mode}
          to={recipient}
          symbol={symbol}
          amount={value}
          usd={usd}
          onClose={(sent) => {
            setReviewing(false);
            if (sent) router.push("/activity");
          }}
        />
      )}
    </div>
  );
}
