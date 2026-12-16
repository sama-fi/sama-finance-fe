"use client";

import { useSettings } from "@/modules/settings/utils/settings";
import { useSession } from "@/components/wallet/session-context";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { useRebalanceReview } from "@/modules/rebalance/hooks/useRebalanceReview";
import { motion } from "motion/react";
import { SavingAmount } from "@/modules/circles/components/saved-fees";
import { ExecutionBreakdown } from "./execution-breakdown";
import { addressUrl, txUrl } from "@/lib/solana";
import Link from "next/link";
import { Icon } from "@/components/icons/icon";
import { TokenLogo } from "@/components/token/token-logo";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KeyValue } from "@/components/ui/key-value";

import { SuccessTick } from "@/components/ui/modal";
import type { MatchRun, RebalanceResult, SwapResult } from "@/modules/match/types/match";
import { money, tokenAmount, tokenAmountPrecise } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";

import { cx } from "@/utils/cx";
import { RouteSteps } from "@/modules/match/components/route-steps";
import { SwapRemainder } from "@/modules/route/components/swap-remainder";
import { JupiterGapRow } from "@/modules/swap/components/jupiter-gap-row";

type Props = {
  run: MatchRun;
  result: SwapResult | RebalanceResult;
  onRetry: () => void;
  /** Called when the person leaves the result, so the progress button elsewhere can reset. */ onLeave: () => void;
  totalAfter: number;
};

const iconTile = "flex size-14 items-center justify-center rounded-full";

function OutcomeIcon({ outcome }: { outcome: Props["result"]["outcome"] }) {
  const pop = {
    initial: { scale: 0.5, opacity: 0 },
    animate: { scale: 1, opacity: 1 },
    transition: { type: "spring", stiffness: 380, damping: 18 },
  } as const;
  if (outcome === "failed")
    return (
      <motion.div
        className={cx(iconTile, "bg-[color-mix(in_srgb,var(--neg)_16%,transparent)] text-neg")}
        {...pop}
      >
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
  const { jup } = useSettings();
  const failed = result.outcome === "failed";
  const swap = result.kind === "swap";
  const pending = result.executions.some((x) => x.route?.status === "pending");
  const routed = result.executions.some((x) => x.route?.status === "confirmed");
  const completed = result.executions.every(
    (x) => x.execution.remaining_atoms === "0" || x.route?.status === "confirmed",
  );
  const rows = swap ? (
    <SwapDetail run={run} result={result} />
  ) : (
    <RebalanceDetail run={run} result={result} />
  );

  return (
    <motion.div
      className={cx(
        "mx-auto mt-2 flex max-w-140 flex-col items-center text-center phone:min-h-[calc(100dvh-210px)] phone:justify-center phone:pt-[calc(1.5rem+env(safe-area-inset-top))] phone:pb-6",
        failed && "min-h-[calc(100dvh-260px)] justify-center",
      )}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <OutcomeIcon outcome={pending ? "none" : routed ? "partial" : result.outcome} />
      <h1 className="mt-3.5 text-[30px] font-semibold tracking-tight">
        {pending
          ? "Checking external swap"
          : routed
            ? completed
              ? "Submitted orders filled"
              : "Partially filled"
            : result.headline}
      </h1>
      {run.spec.submissionNotice && result.kind === "rebalance" && (
        <p className="mt-2 text-sm text-t2">{run.spec.submissionNotice}</p>
      )}

      {swap ? (
        <SwapSummary run={run} result={result} />
      ) : (
        <RebalanceSummary run={run} result={result} totalAfter={totalAfter} />
      )}
      <RouteSteps result={result} />
      <ExecutionBreakdown result={result} />
      <SavingsSummary result={result} />
      {rows}
      {(() => {
        // Legs that sell the same token draw on one wallet balance, so each card only gets what earlier cards leave.
        const claimed: Record<string, bigint> = {};
        return result.executions.map((entry) => {
          if (
            entry.execution.remaining_atoms === "0" ||
            !(jup || entry.route?.status === "pending" || entry.route?.status === "confirmed")
          )
            return null;
          const mint = entry.placed.sellMint;
          const before = claimed[mint] ?? 0n;
          claimed[mint] = before + BigInt(entry.execution.remaining_atoms);
          return <SwapRemainder key={entry.placed.order} entry={entry} reservedAtoms={before} />;
        });
      })()}

      {!pending && (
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
      )}
    </motion.div>
  );
}

/**
 * What the matched part saved against swapping the same input in the Meteora pool just before settlement. Only fills the
 * indexer could compare count; a negative total is shown as it is, not hidden.
 */
function SavingsSummary({ result }: { result: Props["result"] }) {
  const fills = result.executions.flatMap((x) => x.execution.fills);
  if (!fills.length) return null;
  const compared = fills.filter((f) => f.saved_usd != null);
  const total = compared.reduce((sum, f) => sum + (f.saved_usd ?? 0), 0);
  return (
    <Card className="mt-3 w-full text-left">
      <KeyValue label="Saved with SAMA vs Meteora pool">
        {compared.length ? (
          <>
            <b>
              <SavingAmount value={total} />
            </b>
            <span className="ml-1.5 text-xs text-t2">
              {compared.length}/{fills.length} fill{fills.length > 1 ? "s" : ""} compared
            </span>
          </>
        ) : (
          <span className="text-t2">Not compared for this fill</span>
        )}
      </KeyValue>
      <p className="mt-1 text-xs text-t2">
        Compares what you received with a Devnet Meteora quote for the same input, taken just before
        settlement. Negative means the pool would have paid more. Network fees are excluded.
      </p>
    </Card>
  );
}

function SwapSummary({ result }: { run: MatchRun; result: SwapResult }) {
  const entry = result.executions[0]!;
  const received = result.received + Number(entry.route?.received ?? 0) / 10 ** entry.placed.buyDecimals;
  if (!received && entry.route?.status === "pending")
    return <p className="mt-2 text-sm text-t2">Waiting for the wallet balance changes to confirm.</p>;
  if (!received)
    return (
      <p className="mt-2 text-sm text-t2">
        No fill in this round. You can keep your tokens or review a separate swap.
      </p>
    );
  return (
    <>
      <p className="mt-1 text-[13px] text-t2">Confirmed received</p>
      <div className="text-[clamp(32px,6vw,44px)] leading-[1.1] font-bold tracking-tight tabular-nums">
        {tokenAmountPrecise(received, result.to)} {tokenLabel(result.to)}
      </div>
    </>
  );
}

function SwapDetail({ run, result }: { run: MatchRun; result: SwapResult }) {
  return (
    <Card className="mt-3 w-full text-left">
      <KeyValue label={`Round #${run.round.toLocaleString("en-US")}`}>
        {tokenAmountPrecise(result.matchedUnits, result.from)} {tokenLabel(result.from)} matched in round
      </KeyValue>
      <KeyValue label="Minimum for full order">
        {tokenAmountPrecise(result.minReceive, result.to)} {tokenLabel(result.to)}
      </KeyValue>
      {result.executions[0]?.execution.fills.map((f) => (
        <a
          key={f.ring}
          className="block py-1.5 text-sm text-act hover:underline"
          target="_blank"
          rel="noreferrer"
          href={txUrl(f.sig)}
        >
          View ring #{f.ring + 1} on Solana
          {f.saved_usd != null && (
            <>
              {" "}
              · <SavingAmount value={f.saved_usd} /> vs Meteora quote
            </>
          )}
        </a>
      ))}
      {run.outcome === "full" && <JupiterGapRow from={result.from} to={result.to} units={result.amount} />}
      {result.circleId && result.matchedUnits > 0 && (
        <Link
          className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-act hover:underline"
          href={`/circles/${result.circleId}`}
        >
          View Circle proof <Icon name="chev-right" size={16} />
        </Link>
      )}
    </Card>
  );
}

function RebalanceSummary({
  result,
  totalAfter,
}: {
  run: MatchRun;
  result: RebalanceResult;
  totalAfter: number;
}) {
  const { address } = useSession();
  const { refreshing } = usePortfolio();
  const { blocked, plan } = useRebalanceReview();
  const owner = result.executions[0]?.placed.owner;
  if (!address || address !== owner)
    return <p>Reconnect the original wallet to see the current allocation.</p>;
  return (
    <>
      <p className="mt-2 text-[13px] text-t2">Current portfolio value</p>
      <div className="text-3xl font-bold tabular-nums">{blocked || refreshing ? "—" : money(totalAfter)}</div>
      <p className="mt-2 text-sm" role="status">
        {blocked ||
          (refreshing
            ? "Checking wallet balances…"
            : `Largest gap against your current target · ${plan.band.worst?.driftPts.toFixed(2)} pp · ${plan.band.breached ? "Outside your band" : "Within your band"}`)}
      </p>
      <p className="mt-2 text-sm text-t2">
        {result.executions.length} submitted ·{" "}
        {
          result.executions.filter((x) => x.execution.status === "filled" || x.route?.status === "confirmed")
            .length
        }{" "}
        filled in full
      </p>
    </>
  );
}

function RebalanceDetail({ result }: { run: MatchRun; result: RebalanceResult }) {
  return (
    <Card className="mt-3 w-full text-left">
      {result.executions.map(({ placed: p, execution: e, route }) => {
        const sold =
          route?.status === "confirmed"
            ? p.amount
            : p.amount * (1 - Number(e.remaining_atoms) / Number(e.sell_atoms));
        const received =
          Number(BigInt(e.received_atoms) + BigInt(route?.received ?? "0")) / 10 ** p.buyDecimals;
        return (
          <div key={p.order} className="flex items-center gap-2.5 border-t border-bd py-2 first:border-0">
            <TokenLogo symbol={p.from} size={28} />
            <div className="min-w-0 flex-1 text-sm leading-tight">
              <b>
                {tokenLabel(p.from)} → {tokenLabel(p.to)}
              </b>
              <div className="text-xs text-t2">
                {e.fills.length || route?.status === "confirmed"
                  ? `Sold ${tokenAmount(sold)} · Received ${tokenAmount(received)}`
                  : "Not matched in this round"}
              </div>
            </div>
            <div className="grid shrink-0 justify-items-end gap-1 text-right text-xs text-act">
              <a
                href={p.signature ? txUrl(p.signature) : addressUrl(p.order)}
                className="hover:underline"
                target="_blank"
                rel="noreferrer"
              >
                Round #{p.round}
              </a>
              {e.fills.map((f) => (
                <a
                  key={f.ring}
                  className="hover:underline"
                  href={txUrl(f.sig)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ring #{f.ring + 1}
                  {f.saved_usd != null && (
                    <>
                      {" "}
                      · <SavingAmount value={f.saved_usd} /> vs quote
                    </>
                  )}
                </a>
              ))}
            </div>
          </div>
        );
      })}
    </Card>
  );
}
