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
import { toAtoms } from "@/modules/route/utils/atoms";
import { buildRoute, quoteRoute, venueNow, type RouteAsset, type RouteQuote } from "@/modules/route/utils/route";

const SLIPPAGE_BPS = 100;

/**
 * Offers to swap the part of an order that nobody matched. It is an ordinary swap the person signs from their own wallet:
 * SAMA holds no funds and moves nothing on its own. Devnet fills it in the asset's Meteora pool, mainnet on Jupiter.
 */
export function SwapRemainder({ from, to, units }: { from: string; to: string; units: number }) {
  const { address, signAndSend } = useSession();
  const { bySymbol } = useAssets();
  const [quote, setQuote] = useState<RouteQuote | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [sig, setSig] = useState("");
  const venue = venueNow();
  const asRoute = (s: string): RouteAsset | null => { const a = bySymbol[s]; return a ? { symbol: s, mint: a.mint, decimals: a.decimals, tokenProgram: a.tokenProgram } : null; };
  const a = asRoute(from), b = asRoute(to), usdc = asRoute("USDC");
  const atoms = a ? toAtoms(units, a.decimals) : "0";

  useEffect(() => {
    if (!a || !b || !usdc || atoms === "0") return;
    const ctl = new AbortController();
    setQuote(null);
    setError("");
    quoteRoute(a, b, usdc, atoms, SLIPPAGE_BPS, ctl.signal).then(setQuote, (e: unknown) => { if (!ctl.signal.aborted) setError(describeTxError(e)); });
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bySymbol, from, to, atoms, attempt]);

  if (!a || !b || !usdc || atoms === "0") return null;
  const dec = (s: string) => bySymbol[s]!.decimals;
  const outUi = quote ? Number(quote.outAtoms) / 10 ** dec(to) : 0;
  const minUi = quote ? Number(quote.minOutAtoms) / 10 ** dec(to) : 0;

  async function run() {
    if (!address || !a || !b || !usdc) return;
    setBusy(true);
    setError("");
    try {
      const built = await buildRoute(address, a, b, usdc, atoms, SLIPPAGE_BPS);
      setSig(await signAndSend(built.tx));
    } catch (e) {
      setError(describeTxError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mt-3 w-full text-left">
      <div className="flex items-center justify-between gap-3">
        <h3>Swap the rest</h3>
        <VenueBadge venue={venue} />
      </div>
      <p className="mt-1 text-[13px] text-t2">
        {tokenAmount(units)} {tokenLabel(from)} was not matched, so nothing was traded for it. You can swap it for {tokenLabel(to)} {venue === "jupiter" ? "on Jupiter" : "in the Meteora pool"} now. You sign it yourself and SAMA does not move your funds.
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

      {!quote && !error && <p className="mt-3 text-sm text-t2">Getting a price from {venue === "jupiter" ? "Jupiter" : "Meteora"}…</p>}
      {quote && (
        <div className="mt-2">
          <KeyValue label="You send">
            {tokenAmountPrecise(units, from)} {tokenLabel(from)}
          </KeyValue>
          <KeyValue label="You get about">
            {tokenAmountPrecise(outUi, to)} {tokenLabel(to)}
          </KeyValue>
          <KeyValue label={`Least you get (${SLIPPAGE_BPS / 100}% slippage)`}>
            {tokenAmountPrecise(minUi, to)} {tokenLabel(to)}
          </KeyValue>
          <KeyValue label="Price impact">{quote.impactPct == null ? "Not reported" : `${quote.impactPct.toFixed(2)}%`}</KeyValue>
          {quote.hops === 2 && <KeyValue label="Route">Two swaps through USDC, in one transaction</KeyValue>}
          {!quote.depthIsMeasured && <p className="mt-1.5 text-xs text-t3">Devnet only: this pool&apos;s depth is set by SAMA, not copied from a real market, so the price impact is an estimate. On mainnet this swap runs on Jupiter.</p>}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm text-neg">
          {error}
        </p>
      )}
      {sig ? (
        <a className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-act hover:underline" href={txUrl(sig)} target="_blank" rel="noreferrer">
          Swapped. View the transaction
          <Icon name="chev-right" size={16} />
        </a>
      ) : (
        <Button className="mt-3 w-full" variant="primary" disabled={busy || !address || (!quote && !error)} onClick={quote ? run : () => setAttempt((n) => n + 1)}>
          {busy ? "Confirm in your wallet…" : !address ? "Connect your wallet" : error && !quote ? "Try again" : `Swap ${tokenAmount(units)} ${tokenLabel(from)} for ${tokenLabel(to)}`}
        </Button>
      )}
    </Card>
  );
}
