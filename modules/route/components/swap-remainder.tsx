"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/icons/icon";
import { KeyValue } from "@/components/ui/key-value";
import { TokenLogo } from "@/components/token/token-logo";
import { VenueBadge } from "@/components/venue/venue-logo";
import { useSession } from "@/components/wallet/session-context";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { describeTxError } from "@/lib/tx-error";
import { txUrl } from "@/lib/solana";
import { tokenAmount, tokenAmountPrecise } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { address as solanaAddress } from "@solana/kit";
import { rpc } from "@/modules/order/utils/build";
import { useMatch } from "@/modules/match/components/match-provider";
import { signingStore } from "@/modules/match/utils/signing";
import type { OrderExecution } from "@/modules/match/utils/execution";
import { coversRemainder } from "../utils/atoms";
import {
  buildRoute,
  quoteRoute,
  simulateFailure,
  venueNow,
  type RouteAsset,
  type RouteQuote,
} from "@/modules/route/utils/route";

const SLIPPAGE_BPS = 15;

/**
 * Offers to swap the part of an order that nobody matched. It is an ordinary swap the person signs from their own wallet:
 * SAMA holds no funds and moves nothing on its own. Devnet fills it in the asset's Meteora pool, mainnet on Jupiter.
 */
export function SwapRemainder({
  entry,
  reservedAtoms = 0n,
}: {
  entry: OrderExecution;
  /** Atoms of the same token that cards above this one already count on. */
  reservedAtoms?: bigint;
}) {
  const { placed, execution, route } = entry;
  const { from, to } = placed;
  const { updateRoute } = useMatch();
  const atoms = execution.remaining_atoms;
  const units = placed.amount * (Number(atoms) / Number(placed.sellAtoms));
  const { address, signAndSend } = useSession();
  const { bySymbol } = useAssets();
  const [quote, setQuote] = useState<RouteQuote | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Atoms of the sold token the wallet actually holds now (null while unknown). The order only delegates spending, so
  // the funds can already be gone even though the order shows a remainder.
  const [held, setHeld] = useState<bigint | null>(null);
  const sig = route?.signature;
  const venue = venueNow();
  const asRoute = (s: string): RouteAsset | null => {
    const a = bySymbol[s];
    return a ? { symbol: s, mint: a.mint, decimals: a.decimals, tokenProgram: a.tokenProgram } : null;
  };
  const a = asRoute(from),
    b = asRoute(to),
    usdc = asRoute("USDC");
  const canQuote =
    execution.final &&
    atoms !== "0" &&
    a?.mint === placed.sellMint &&
    b?.mint === placed.buyMint &&
    address === placed.owner;
  const tracking = route?.status === "confirmed" || route?.status === "pending";

  useEffect(() => {
    if (!a || !b || !usdc || !canQuote || tracking) return;
    const ctl = new AbortController();
    setQuote(null);
    setError("");
    quoteRoute(a, b, usdc, atoms, SLIPPAGE_BPS, ctl.signal).then(
      (q) => {
        if (!ctl.signal.aborted) setQuote(q);
      },
      (e: unknown) => {
        if (!ctl.signal.aborted) setError(describeTxError(e));
      },
    );
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bySymbol, from, to, atoms, attempt, canQuote, tracking]);

  /** What the wallet holds of the sold token right now, summed over its token accounts. Null when the read fails. */
  async function readHeld(): Promise<bigint | null> {
    if (!address) return null;
    try {
      const r = await rpc
        .getTokenAccountsByOwner(
          solanaAddress(address),
          { mint: solanaAddress(placed.sellMint) },
          { encoding: "jsonParsed", commitment: "confirmed" },
        )
        .send();
      let sum = 0n;
      for (const acc of r.value) {
        const amt = (acc.account.data as { parsed?: { info?: { tokenAmount?: { amount?: string } } } }).parsed
          ?.info?.tokenAmount?.amount;
        if (amt) sum += BigInt(amt);
      }
      setHeld(sum);
      return sum;
    } catch {
      return null;
    }
  }

  // Keep the balance fresh: the funds can be spent by another leg or another tab while this card stays open.
  useEffect(() => {
    if (!canQuote || !address || tracking) return;
    void readHeld();
    const t = setInterval(() => void readHeld(), 10_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canQuote, address, placed.sellMint, attempt, tracking]);

  if (tracking && sig)
    return (
      <Card className="mt-3 w-full text-left">
        <p role="status" className="text-sm">
          {route.status === "confirmed"
            ? "External swap confirmed"
            : "Checking external swap. Do not resubmit."}{" "}
          · {tokenLabel(from)} → {tokenLabel(to)}
        </p>
        <a className="text-sm text-act hover:underline" href={txUrl(sig)} target="_blank" rel="noreferrer">
          View transaction
        </a>
      </Card>
    );
  if (!a || !b || !usdc || !canQuote)
    return <p className="mt-3 text-sm text-t2">Use the original wallet and pair to review this remainder.</p>;
  const short = held !== null && held - reservedAtoms < BigInt(atoms);
  const dec = (s: string) => bySymbol[s]!.decimals;
  const outUi = quote ? Number(quote.outAtoms) / 10 ** dec(to) : 0;
  const minUi = quote ? Number(quote.minOutAtoms) / 10 ** dec(to) : 0;
  const belowLimit = !!quote && !coversRemainder(placed.sellAtoms, placed.minAtoms, atoms, quote.minOutAtoms);
  // How far the pool floor sits under the share of the signed minimum that this remainder represents.
  const requiredOut = (BigInt(placed.minAtoms) * BigInt(atoms)) / BigInt(placed.sellAtoms);
  const shortfallPct =
    quote && belowLimit && requiredOut > 0n
      ? Math.max(0, (1 - Number(quote.minOutAtoms) / Number(requiredOut)) * 100)
      : 0;

  async function run() {
    // Read the balance again right now: it may have changed since the card opened.
    const now = await readHeld();
    if (now === null) {
      setError("Could not verify your balance. Retry before signing.");
      return;
    }
    // A quote under the signed minimum is allowed only through the explicit "Swap anyway" button.
    if (now - reservedAtoms < BigInt(atoms)) return;
    if (!address || !a || !b || !usdc || !quote || busy || signingStore.get() || tracking || !canQuote)
      return;
    signingStore.set({ kind: "swap", status: "Checking the unmatched amount…" });
    setBusy(true);
    setError("");
    let sent: Uint8Array | null = null;
    try {
      const built = await buildRoute(address, a, b, usdc, atoms, SLIPPAGE_BPS);
      if (built.inAtoms !== atoms) throw new Error("The route amount differs from the unmatched amount.");
      if (!coversRemainder(placed.sellAtoms, placed.minAtoms, atoms, built.minOutAtoms)) {
        setQuote(built);
        setError("The updated route falls below your original minimum.");
        return;
      }
      if (
        BigInt(built.minOutAtoms) < BigInt(quote.minOutAtoms) ||
        built.path.join("/") !== quote.path.join("/")
      ) {
        setQuote(built);
        setError(
          "The price moved a little. The amounts above are updated. Check them, then press the button again.",
        );
        return;
      }
      // Check the original order's cumulative fill again before signing a separate transaction.
      const [account, batch] = (
        await rpc
          .getMultipleAccounts([solanaAddress(placed.order), solanaAddress(placed.batch)], {
            encoding: "base64",
            commitment: "confirmed",
          })
          .send()
      ).value;
      if (!account || !batch || account.owner !== placed.program || batch.owner !== placed.program)
        throw new Error("Could not verify the original order and round.");
      const decode = (encoded: string) =>
        new DataView(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)).buffer);
      const order = decode(account.data[0]),
        round = decode(batch.data[0]);
      // Anchor BatchState 3 = Rejected, 5 = Settled. Both prevent further ring fills.
      if (
        round.getBigUint64(8, true) !== BigInt(placed.round) ||
        ![3, 5].includes(round.getUint8(16)) ||
        order.getBigUint64(40, true) !== BigInt(placed.round) ||
        order.getBigUint64(88, true) !== BigInt(placed.sellAtoms) ||
        order.getBigUint64(96, true) + BigInt(atoms) !== BigInt(placed.sellAtoms)
      ) {
        throw new Error("Order totals changed. Check Activity before swapping.");
      }
      sent = built.tx;
      const signature = await signAndSend(built.tx);
      updateRoute(placed.order, { status: "pending", signature });
    } catch (e) {
      let msg = describeTxError(e);
      // A wallet's own "simulation failed" hides the cause: replay the swap through the RPC to name it.
      if (sent && msg.startsWith("This could not be completed")) {
        const why = await simulateFailure(sent);
        if (why) msg = describeTxError(why);
      }
      setError(msg);
      void readHeld();
    } finally {
      signingStore.set(null);
      setBusy(false);
    }
  }

  if (short)
    return (
      <Card className="mt-3 w-full text-left">
        <p role="status" className="text-[13px] text-t2">
          <b className="text-t1">
            {tokenLabel(from)} → {tokenLabel(to)}
          </b>
          : {tokenAmount(units)} {tokenLabel(from)} was left unmatched, but your wallet has{" "}
          {tokenAmountPrecise(Math.max(0, Number(held - reservedAtoms)) / 10 ** dec(from), from)}{" "}
          {tokenLabel(from)} available for it now. It was probably already swapped or used by another order,
          so there is nothing left to swap here.
        </p>
      </Card>
    );

  return (
    <Card className="mt-3 w-full text-left">
      <div className="flex items-center justify-between gap-3">
        <h3>
          Swap the rest · {tokenLabel(from)} → {tokenLabel(to)}
        </h3>
        <VenueBadge venue={venue} />
      </div>
      <p className="mt-1 text-[13px] text-t2">
        {tokenAmount(units)} {tokenLabel(from)} remains from this order. You can keep it or swap it for{" "}
        {tokenLabel(to)} {venue === "jupiter" ? "on Jupiter" : "in the Meteora pool"} with a separate
        signature and a new minimum.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-sm font-semibold" aria-label="Route">
        {(quote?.path ?? [from, to]).map((s, i, all) => (
          <span key={`${s}-${i}`} className="inline-flex items-center gap-1.5">
            <TokenLogo symbol={s} size={20} />
            {tokenLabel(s)}
            {i < all.length - 1 && <Icon name="chev-right" size={14} className="text-t3" />}
          </span>
        ))}
      </div>

      {!quote && !error && (
        <p className="mt-3 text-sm text-t2">
          Getting a price from {venue === "jupiter" ? "Jupiter" : "Meteora"}…
        </p>
      )}
      {quote && (
        <div className="mt-2">
          <KeyValue label="You send">
            {tokenAmountPrecise(units, from)} {tokenLabel(from)}
          </KeyValue>
          {held !== null && (
            <KeyValue label="Available in your wallet">
              {tokenAmountPrecise(Math.max(0, Number(held - reservedAtoms)) / 10 ** dec(from), from)}{" "}
              {tokenLabel(from)}
            </KeyValue>
          )}
          <KeyValue label="You get about">
            {tokenAmountPrecise(outUi, to)} {tokenLabel(to)}
          </KeyValue>
          <KeyValue label={`Least you get (${SLIPPAGE_BPS / 100}% per hop)`}>
            {tokenAmountPrecise(minUi, to)} {tokenLabel(to)}
          </KeyValue>
          <KeyValue label="Price impact">
            {quote.impactPct == null ? "Not reported" : `${quote.impactPct.toFixed(2)}%`}
          </KeyValue>
          {quote.hops === 2 && <KeyValue label="Route">Two swaps through USDC, in one transaction</KeyValue>}
          {!quote.depthIsMeasured && (
            <p className="mt-1.5 text-xs text-t3">
              Devnet only: this pool&apos;s depth is set by SAMA, not copied from a real market, so the price
              impact is an estimate. On mainnet this swap runs on Jupiter.
            </p>
          )}
        </div>
      )}

      {short && (
        <p role="alert" className="mt-2 text-sm text-neg">
          Your wallet holds only {tokenAmountPrecise(Number(held) / 10 ** dec(from), from)} {tokenLabel(from)}{" "}
          now, less than this remainder, so the swap cannot go through. The tokens were probably already used
          or moved.
        </p>
      )}
      {belowLimit && (
        <p role="status" className="mt-2 text-sm text-warn">
          This pool quote is {shortfallPct.toFixed(2)}% below the share of your signed minimum that this remainder
          represents. This swap is separate from your order, so you can still swap at this price or keep the{" "}
          {tokenLabel(from)}.
        </p>
      )}
      {error && !short && !belowLimit && (
        <p role="alert" className="mt-2 text-sm text-neg">
          {error}
        </p>
      )}
      {route?.status === "failed" && (
        <a className="block text-sm text-neg" href={txUrl(route.signature)} target="_blank" rel="noreferrer">
          External swap failed · View transaction
        </a>
      )}
      <Button
        className="mt-3 w-full"
        variant="primary"
        disabled={busy || short || (!quote && !error)}
        onClick={quote ? run : () => setAttempt((n) => n + 1)}
      >
        {busy
          ? "Confirm in your wallet…"
          : error && !quote
            ? "Try again"
            : belowLimit
              ? `Swap anyway · ${tokenAmount(units)} ${tokenLabel(from)}`
              : `Swap ${tokenAmount(units)} ${tokenLabel(from)} for ${tokenLabel(to)}`}
      </Button>
      {belowLimit && !busy && (
        <Button className="mt-2 w-full" variant="default" onClick={() => setAttempt((n) => n + 1)}>
          Refresh quote
        </Button>
      )}
    </Card>
  );
}
