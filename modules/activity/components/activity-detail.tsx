"use client";

import Link from "next/link";
import { MatchBar } from "@/components/ui/match-bar";
import { SavingAmount } from "@/modules/circles/components/saved-fees";
import { KeyValue } from "@/components/ui/key-value";
import { Drawer } from "@/components/ui/drawer";
import { money, tokenAmountPrecise } from "@/lib/format";
import { txUrl } from "@/lib/solana";
import type { Activity } from "@/modules/portfolio/types/portfolio";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { PRICE_GUARD_PCT } from "@/modules/swap/constants/swap";
import { cx } from "@/utils/cx";

const TITLE = {
  swap: "Swap",
  rebalance: "Rebalance",
  deposit: "Deposit",
  withdraw: "Withdrawal",
  faucet: "Faucet claim",
  tx: "Transaction",
} as const;

function Matched({ pct }: { pct: number }) {
  return (
    <>
      <KeyValue label="Matched in SAMA">
        <span className="text-match">{Math.round(pct)}%</span>
      </KeyValue>
      <MatchBar className="mb-1" matched={pct} />
    </>
  );
}

function Body({ a }: { a: Activity }) {
  if (a.kind === "swap") {
    return (
      <>
        <KeyValue label="You paid">
          {tokenAmountPrecise(a.from[1], a.from[0])} {tokenLabel(a.from[0])}
        </KeyValue>
        {!a.failed && (
          <KeyValue label="You got">
            <span className="text-pos">
              {tokenAmountPrecise(a.to[1], a.to[0])} {tokenLabel(a.to[0])}
            </span>
          </KeyValue>
        )}
        {a.venue && <KeyValue label="Venue">{a.venue} · separate swap, not matched in SAMA</KeyValue>}
        {a.orderAmount && (
          <KeyValue label="Original order">
            {tokenAmountPrecise(a.orderAmount, a.from[0])} {tokenLabel(a.from[0])}
          </KeyValue>
        )}
        {a.savedUsd != null && (
          <KeyValue label="Saved vs Meteora quote">
            <SavingAmount value={a.savedUsd} />
          </KeyValue>
        )}
        {!a.venue && (
        <KeyValue label="Circle">
          {a.circleId ? (
            <Link href={`/circles/${a.circleId}`} className="text-act hover:underline">
              {a.circleName}
            </Link>
          ) : (
            "None"
          )}
        </KeyValue>
        )}
        <KeyValue label="Transaction">
          <a href={txUrl(a.sig)} target="_blank" rel="noreferrer" className="text-act hover:underline">
            {a.venue ? "View swap on Solana" : "View fill on Solana"}
          </a>
        </KeyValue>
        {!a.venue && (
          <KeyValue label="Price vs reference">
            {a.failed
              ? `Moved past ${PRICE_GUARD_PCT.toFixed(1)}% guard`
              : `Within ${PRICE_GUARD_PCT.toFixed(1)}% of reference`}
          </KeyValue>
        )}
      </>
    );
  }
  if (a.kind === "rebalance") {
    return (
      <>
        <KeyValue label="Trades">{a.trades}</KeyValue>
        <KeyValue label="Value traded">{money(a.usd)}</KeyValue>
        <Matched pct={a.matchedPct} />
      </>
    );
  }
  if (a.kind === "tx") {
    return (
      <>
        <KeyValue label="Status">
          {a.status === "failed" ? "Failed" : a.status === "pending" ? "Waiting for confirmation" : "Confirmed"}
        </KeyValue>
        {a.reason && <KeyValue label="Why">{a.reason}</KeyValue>}
        <KeyValue label="Transaction">
          <a
            href={txUrl(a.sig)}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-[13px] text-act hover:underline"
          >
            {a.sig.slice(0, 8)}…{a.sig.slice(-6)}
          </a>
        </KeyValue>
      </>
    );
  }
  if (a.kind === "faucet") {
    return (
      <>
        <KeyValue label="Received">
          <span className="text-pos">
            {tokenAmountPrecise(a.amount, a.symbol)} {tokenLabel(a.symbol)}
          </span>
        </KeyValue>
        <KeyValue label="From">SAMA faucet (devnet)</KeyValue>
        <KeyValue label="Transaction">
          <a
            href={txUrl(a.sig)}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-[13px] text-act hover:underline"
          >
            {a.sig.slice(0, 8)}…{a.sig.slice(-6)}
          </a>
        </KeyValue>
      </>
    );
  }
  return (
    <>
      <KeyValue label="Amount">
        {tokenAmountPrecise(a.amount, a.symbol ?? "USDC")} {tokenLabel(a.symbol ?? "USDC")}
      </KeyValue>
      <KeyValue label={a.kind === "deposit" ? "From" : "To"}>
        <span className="font-mono text-[13px]">{a.address}</span>
      </KeyValue>
    </>
  );
}

/** Receipt for one history line. */
export function ActivityDetail({ activity: a, onClose }: { activity: Activity; onClose: () => void }) {
  const failed = a.kind === "tx" ? a.status === "failed" : (a.kind === "swap" || a.kind === "rebalance") && !!a.failed;
  const waiting = a.kind === "tx" && a.status === "pending";
  return (
    <Drawer title={TITLE[a.kind]} onClose={onClose}>
      <div className="mb-3 flex items-center justify-between">
        <span
          className={cx(
            "rounded-full px-2.5 py-0.5 text-xs font-medium",
            failed
              ? "bg-[color-mix(in_srgb,var(--neg)_14%,transparent)] text-neg"
              : waiting
                ? "bg-s2 text-t2"
                : "bg-[color-mix(in_srgb,var(--pos)_13%,transparent)] text-pos",
          )}
        >
          {failed ? "Failed" : waiting ? "Waiting" : a.kind === "swap" ? "Fill confirmed" : "Complete"}
        </span>
        <span className="text-xs text-t3">
          {new Date(a.ts).toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </span>
      </div>
      <div className="[&>div]:border-t [&>div]:border-bd [&>div:first-child]:border-0">
        <Body a={a} />
      </div>
    </Drawer>
  );
}
