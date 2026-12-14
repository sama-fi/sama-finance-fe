"use client";

import { motion } from "motion/react";
import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons/icon";
import { TokenLogo } from "@/components/token/token-logo";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KeyValue } from "@/components/ui/key-value";
import { MatchBar } from "@/components/ui/match-bar";
import { SuccessTick } from "@/components/ui/modal";
import type { MatchRun, RebalanceResult, SwapResult } from "@/modules/match/types/match";
import { money, tokenAmount, tokenAmountPrecise } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { usePhone } from "@/lib/hooks/use-phone";
import { cx } from "@/utils/cx";
import { SwapRemainder } from "@/modules/route/components/swap-remainder";
import { JupiterGapRow } from "@/modules/swap/components/jupiter-gap-row";

type Props = { run: MatchRun; result: SwapResult | RebalanceResult; onRetry: () => void; /** Called when the person leaves the result, so the progress button elsewhere can reset. */ onLeave: () => void; totalAfter: number };

const iconTile = "flex size-14 items-center justify-center rounded-full";

function OutcomeIcon({ outcome }: { outcome: Props["result"]["outcome"] }) {
  const pop = { initial: { scale: 0.5, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { type: "spring", stiffness: 380, damping: 18 } } as const;
  if (outcome === "failed")
    return (
      <motion.div className={cx(iconTile, "bg-[color-mix(in_srgb,var(--neg)_16%,transparent)] text-neg")} {...pop}>
        <Icon name="alert" size={28} />
      </motion.div>
    );
  if (outcome === "none")
    return (
      <motion.div className={cx(iconTile, "bg-s2 text-t2")} {...pop}>
        <Icon name="clock" size={28} />
      </motion.div>
    );
  return <SuccessTick />;
}

/** What a finished order did: the headline, what you got, and how it was filled. */
export function MatchResult({ run, result, onRetry, onLeave, totalAfter }: Props) {
  const failed = result.outcome === "failed";
  const swap = result.kind === "swap";
  const rows = swap ? <SwapDetail run={run} result={result} /> : <RebalanceDetail run={run} result={result} />;

  return (
    <motion.div className={cx("mx-auto mt-2 flex max-w-140 flex-col items-center text-center phone:min-h-[calc(100dvh-210px)] phone:justify-center phone:pt-[calc(1.5rem+env(safe-area-inset-top))] phone:pb-6", failed && "min-h-[calc(100dvh-260px)] justify-center")} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <OutcomeIcon outcome={result.outcome} />
      <h1 className="mt-3.5 text-[30px] font-semibold tracking-tight">{result.headline}</h1>

      {swap ? <SwapSummary run={run} result={result} /> : <RebalanceSummary run={run} result={result} totalAfter={totalAfter} />}
      {rows}
      {result.kind === "rebalance" && (result.outcome === "partial" || result.outcome === "none") && <RebalanceLeftovers result={result} />}
      {swap && result.kind === "swap" && (result.outcome === "partial" || result.outcome === "none") && result.returnedUnits > 0 && <SwapRemainder from={result.from} to={result.to} units={result.returnedUnits} />}

      <div className="mt-5 flex flex-wrap justify-center gap-2 phone:mt-6 phone:w-full phone:flex-col phone:[&>*]:w-full">
        {failed ? (
          <>
            <Button variant="primary" onClick={onRetry}>
              <Icon name="refresh" size={18} />
              Try again
            </Button>
            <Link className={buttonClass({})} href={swap ? "/swap" : "/rebalance"} onClick={onLeave}>
              Back
            </Link>
          </>
        ) : (
          <>
            <Link className={buttonClass({ variant: "primary" })} href="/" onClick={onLeave}>
              Done
            </Link>
            <Link className={buttonClass({})} href={swap ? "/swap" : "/activity"} onClick={onLeave}>
              {swap ? "Swap again" : "View activity"}
            </Link>
          </>
        )}
      </div>
    </motion.div>
  );
}

/** The part of each rebalance order that nobody matched, as swaps the person can sign: a stock sells into USDC, a purchase buys with USDC. */
function RebalanceLeftovers({ result }: { result: RebalanceResult }) {
  const left = result.legs
    .map((leg) => ({ leg, rest: 1 - Math.min(1, Math.max(0, leg.share)) }))
    .filter(({ leg, rest }) => rest > 0.001 && leg.symbol !== "USDC" && (leg.side === "sell" ? leg.units * rest : leg.usd * rest) > 0);
  const shown = left.slice(0, 4);
  return (
    <>
      {shown.map(({ leg, rest }) => (
        <SwapRemainder key={leg.symbol} from={leg.side === "sell" ? leg.symbol : "USDC"} to={leg.side === "sell" ? "USDC" : leg.symbol} units={leg.side === "sell" ? leg.units * rest : leg.usd * rest} />
      ))}
      {left.length > shown.length && (
        <p className="mt-3 text-[13px] text-t2">
          {left.length - shown.length} more orders were not matched. Swap them one by one from the <Link className="font-semibold text-act hover:underline" href="/swap">Swap page</Link>.
        </p>
      )}
    </>
  );
}

function SwapSummary({ run, result }: { run: MatchRun; result: SwapResult }) {
  if (result.outcome === "failed")
    return (
      <p className="mt-1.5 text-base text-t2">
        Check Activity for your wallet’s latest transactions before placing another swap.
      </p>
    );
  const where = result.circleName;
  return (
    <>
      <p className="mt-1 text-[13px] text-t2">You got</p>
      <div className="text-[clamp(32px,6vw,44px)] leading-[1.1] font-bold tracking-tight tabular-nums">
        {tokenAmountPrecise(result.received, result.to)} {tokenLabel(result.to)}
      </div>
      <p className="mt-2 text-t2">
        {result.outcome === "full"
          ? `All of it matched in Circle ${where}.`
          : result.outcome === "partial"
            ? `${Math.round(result.matchedPct)}% matched in Circle ${where}. ${tokenAmount(result.returnedUnits)} ${tokenLabel(result.from)} was not traded and stays in your wallet.`
            : `No one matched in ${run.waitMinutes} minutes. Your ${tokenAmount(result.amount)} ${tokenLabel(result.from)} was not traded and stays in your wallet.`}
      </p>
    </>
  );
}

function SwapDetail({ run, result }: { run: MatchRun; result: SwapResult }) {
  const phone = usePhone();
  const [toggled, setToggled] = useState<boolean | null>(null);
  if (result.outcome === "failed") return null;
  // The list of people is open on desktop and folded on phones until tapped.
  const open = toggled ?? !phone;
  return (
    <Card className="mt-5 w-full text-left">
      <KeyValue label="Matched in SAMA">
        <span className="text-match">
          {tokenAmount(result.matchedUnits)} {tokenLabel(result.from)} ({Math.round(result.matchedPct)}%)
        </span>
      </KeyValue>
      <MatchBar className="my-1" matched={result.matchedPct} />
      <KeyValue label="Not traded, stays in your wallet">
        {tokenAmount(result.returnedUnits)} {tokenLabel(result.from)}
      </KeyValue>
      {run.outcome !== "none" && <KeyValue label="Matched in">Round #{run.round.toLocaleString("en-US")}, at the reference price</KeyValue>}
      <KeyValue label="Minimum you set">
        {tokenAmountPrecise(result.minReceive, result.to)} {tokenLabel(result.to)}
      </KeyValue>
      <JupiterGapRow from={result.from} to={result.to} units={result.amount} />
      {result.fills.length > 0 && (
        <>
          <button type="button" aria-expanded={open} onClick={() => setToggled(!open)} className="mt-3.5 mb-1 flex w-full items-center justify-between text-left">
            <h3>Matched with · {result.fills.length}</h3>
            <Icon name="chev-down" size={16} className={cx("text-t2 transition-transform", open && "rotate-180")} />
          </button>
          {open && result.fills.map((f) => (
            <div key={f.at} className="flex items-center gap-2.5 border-t border-bd py-2 first:border-0">
              <span className={cx("flex size-8 items-center justify-center rounded-full text-xs font-bold", f.agent ? "bg-agentsoft text-agent" : "bg-s2")}>{f.agent ? <Icon name="robot" size={16} /> : f.wallet.slice(0, 2)}</span>
              <b className="flex-1 font-semibold">
                {f.wallet}
                
              </b>
              <span className="tabular-nums">
                {tokenAmount(f.units)} {tokenLabel(result.from)}
              </span>
            </div>
          ))}
        </>
      )}
      {result.circleId && (
        <Link className="mt-3.5 inline-flex items-center gap-1 text-[13px] font-semibold text-act hover:underline" href={`/circles/${result.circleId}`}>
          View Circle proof
          <Icon name="chev-right" size={16} />
        </Link>
      )}
    </Card>
  );
}

function RebalanceSummary({ run, result, totalAfter }: { run: MatchRun; result: RebalanceResult; totalAfter: number }) {
  if (result.outcome === "failed")
    return <p className="mt-1.5 text-base text-t2">Check Activity for your wallet’s latest transactions before placing another rebalance.</p>;
  return (
    <>
      <p className="mt-1 text-[13px] text-t2">Portfolio value after</p>
      <div className="text-[clamp(32px,6vw,44px)] leading-[1.1] font-bold tracking-tight tabular-nums">{money(totalAfter)}</div>
      <p className="mt-2 text-t2">
        {result.outcome === "none" ? `No one matched in ${run.waitMinutes} minutes. Nothing was traded and your funds stay in your wallet.` : `${Math.round(result.matchedPct)}% matched in Circles${result.outcome === "partial" ? ", the rest was not traded" : ""}.`}
        {result.outcome === "full" && ` The estimated minimum was ${money(result.minAfter)}.`}
      </p>
    </>
  );
}

function RebalanceDetail({ run, result }: { run: MatchRun; result: RebalanceResult }) {
  if (result.outcome === "failed") return null;
  return (
    <Card className="mt-5 w-full text-left">
      {result.legs.map((leg) => (
        <div key={leg.symbol} className="flex items-center gap-2.5 border-t border-bd py-2 first:border-0">
          <TokenLogo symbol={leg.symbol} size={28} />
          <span className="flex-1">
            <b className="font-semibold">
              {leg.side === "sell" ? "Sold" : "Bought"} {tokenAmount(leg.units * leg.share)} {tokenLabel(leg.symbol)}
            </b>
            <small className="block text-t3">
              {Math.round(leg.share * 100)}% matched in {leg.circleName}
            </small>
          </span>
          <span className="tabular-nums">{money(leg.usd)}</span>
        </div>
      ))}
      {run.outcome !== "none" && <KeyValue label="Matched in">Round #{run.round.toLocaleString("en-US")}, at the reference price</KeyValue>}
    </Card>
  );
}
