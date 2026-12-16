import { money, tokenAmountPrecise } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import type { IconName } from "@/components/icons/icon";
import type { Activity } from "@/modules/portfolio/types/portfolio";

/** Short text for a history line in the Overview list. */
export function brief(a: Activity): { icon: IconName; title: string; status: string; bad: boolean } {
  if (a.kind === "swap") {
    return {
      icon: "swap",
      title: `${tokenLabel(a.from[0])} → ${tokenLabel(a.to[0])}`,
      status: a.failed ? "Not sent · price moved" : "Completed",
      bad: !!a.failed,
    };
  }
  if (a.kind === "rebalance") {
    return {
      icon: "rebalance",
      title: "Rebalance to target",
      status: a.failed ? "Not sent · price moved" : `Completed · ${a.trades} trades`,
      bad: !!a.failed,
    };
  }
  if (a.kind === "tx") {
    return {
      icon: "activity",
      title: "Wallet transaction",
      status: a.status === "failed" ? "Failed" : a.status === "pending" ? "Waiting for confirmation" : "Confirmed",
      bad: a.status === "failed",
    };
  }
  if (a.kind === "faucet") {
    return {
      icon: "water",
      title: `Faucet · ${tokenLabel(a.symbol)}`,
      status: `Received · ${tokenAmountPrecise(a.amount, a.symbol)} ${tokenLabel(a.symbol)}`,
      bad: false,
    };
  }
  const dep = a.kind === "deposit";
  return {
    icon: dep ? "deposit" : "withdraw",
    title: `${dep ? "Received" : "Sent"} ${tokenLabel(a.symbol ?? "USDC")}`,
    status: `Completed · ${tokenAmountPrecise(a.amount, a.symbol ?? "USDC")} ${tokenLabel(a.symbol ?? "USDC")}`,
    bad: false,
  };
}

/** Title, subtitle and the two right-hand lines of a row in the Activity list. */
export function describeRow(a: Activity): {
  title: string;
  sub: string;
  primary: string;
  primaryGood: boolean;
  secondary: string;
} {
  if (a.kind === "swap") {
    const [from, fromAmt] = a.from;
    const [to, toAmt] = a.to;
    const sell = `${tokenAmountPrecise(fromAmt, from)} ${tokenLabel(from)}`;
    return {
      title: a.failed ? "Swap failed" : `Swapped ${tokenLabel(from)} for ${tokenLabel(to)}`,
      sub: a.failed
        ? "Nothing traded"
        : a.venue
          ? `Separate swap via ${a.venue}`
          : a.orderAmount
          ? `Filled ${tokenAmountPrecise(fromAmt, from)} of ${tokenAmountPrecise(a.orderAmount, from)} ${tokenLabel(from)}`
          : `Fill in Circle ${a.circleName ?? ""}`,
      primary: a.failed ? sell : `+${tokenAmountPrecise(toAmt, to)} ${tokenLabel(to)}`,
      primaryGood: !a.failed,
      secondary: a.failed ? "Not sent" : `-${sell}`,
    };
  }
  if (a.kind === "rebalance") {
    return {
      title: a.failed ? "Rebalance failed" : `Rebalanced with ${a.trades} trades`,
      sub: a.failed
        ? "Price moved past the guard. Nothing was traded"
        : `${Math.round(a.matchedPct)}% matched in Circles`,
      primary: money(a.usd),
      primaryGood: false,
      secondary: a.failed ? "Not sent" : "traded",
    };
  }
  if (a.kind === "tx") {
    return {
      title: a.status === "failed" ? "Transaction failed" : "Wallet transaction",
      sub: a.status === "failed" ? (a.reason ?? "Nothing was traded") : a.status === "pending" ? "Waiting for confirmation" : "Confirmed on Solana",
      primary: a.status === "failed" ? "Failed" : a.status === "pending" ? "Waiting" : "Confirmed",
      primaryGood: a.status === "success",
      secondary: `${a.sig.slice(0, 6)}…${a.sig.slice(-4)}`,
    };
  }
  if (a.kind === "faucet") {
    return {
      title: `Claimed ${tokenLabel(a.symbol)} from the faucet`,
      sub: "Free test tokens on devnet",
      primary: `+${tokenAmountPrecise(a.amount, a.symbol)} ${tokenLabel(a.symbol)}`,
      primaryGood: true,
      secondary: "",
    };
  }
  const dep = a.kind === "deposit";
  return {
    title: dep ? "Received" : "Sent",
    sub: `${dep ? "From" : "To"} ${a.address}`,
    primary: `${dep ? "+" : "-"}${tokenAmountPrecise(a.amount, a.symbol ?? "USDC")} ${tokenLabel(a.symbol ?? "USDC")}`,
    primaryGood: dep,
    secondary: "",
  };
}
