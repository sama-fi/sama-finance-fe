"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/components/wallet/session-context";
import { money } from "@/lib/format";
import { env } from "@/lib/env";
import { signingStore } from "@/modules/match/utils/signing";
import { useMatch } from "@/modules/match/components/match-provider";
import { invitation, type Interest, type Ticket } from "../utils/interest";
import { requestSearch, swapLink, useCircleSearch } from "./search-provider";

/** An opt-in message only. No sealed order or wallet transaction is submitted. */
export function FindCounterparty({ order, manualSwap = false }: { order?: Interest; manualSwap?: boolean }) {
  const { address, signInterest } = useSession();
  const { search, join, stop, status } = useCircleSearch();
  const { run, result, routing } = useMatch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (env.cluster !== "devnet" || !address || !signInterest || (run && !result) || routing) return null;
  if (search)
    return (
      <div className="my-3 rounded-xl border border-cardbd p-3 text-sm" role="status">
        <b>
          {search.match ? "Potential partner" : "Searching for a reverse swap"} · {search.from} → {search.to}
        </b>
        <p className="mt-1 text-t2">
          Up to {money(search.match?.usd ?? search.usd)} · Keep this tab open. Both wallets must review and
          submit in the same round.
        </p>
        <div className="mt-2 flex gap-4">
          {search.match && (
            <Link className="font-medium text-act" href={swapLink(search)}>
              Review swap
            </Link>
          )}
          <button type="button" onClick={() => stop()}>
            Stop search
          </button>
        </div>
      </div>
    );
  if (!order || !Number.isFinite(order.usd) || order.usd < 1) return null;
  async function start() {
    if (!order || !address || !signInterest || busy || signingStore.get()) return;
    setBusy(true);
    setError("");
    signingStore.set({ kind: manualSwap ? "swap" : "rebalance", status: "Confirm the search message…" });
    try {
      const { from, to, usd } = order;
      const ticket: Ticket = await requestSearch({ action: "request", from, to, usd });
      if (
        ticket.from !== from ||
        ticket.to !== to ||
        ticket.usd !== Math.floor(usd * 100) / 100 ||
        !Number.isFinite(ticket.expires) ||
        ticket.expires <= Date.now()
      )
        throw new Error("Review the pair again.");
      const bytes = await signInterest(new TextEncoder().encode(invitation(ticket)));
      const joined = await requestSearch({
        action: "join",
        owner: address,
        ticket: ticket.id,
        signature: btoa(String.fromCharCode(...bytes)),
      });
      join({ ...ticket, ...joined, manualSwap });
    } catch {
      setError("Search did not start. No order was placed.");
    } finally {
      signingStore.set(null);
      setBusy(false);
    }
  }
  return (
    <div className="my-3 text-sm">
      <button
        type="button"
        disabled={busy}
        className="font-medium text-act disabled:opacity-50"
        onClick={start}
      >
        Find a partner for {order.from} → {order.to} · {money(order.usd)}
      </button>
      <p className="mt-1 text-xs text-t2">
        Optional Devnet search. Share this pair and amount with SAMA for five minutes. Signing the message
        does not place a trade.
      </p>
      {(error || status) && (
        <p role="status" className="mt-1 text-xs text-warn">
          {error || status}
        </p>
      )}
    </div>
  );
}
