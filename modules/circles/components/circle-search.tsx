"use client";

import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { useSession } from "@/components/wallet/session-context";
import { buttonClass } from "@/components/ui/button";
import { env } from "@/lib/env";
import { money, pct } from "@/lib/format";
import { useFetchActivity } from "@/modules/indexer/hooks/useIndexer";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { useRebalanceReview } from "@/modules/rebalance/hooks/useRebalanceReview";
import { useMarketRead } from "@/modules/rebalance/hooks/useMarketRead";
import { adviceFacts } from "@/modules/rebalance/utils/advisor";
import { askAi } from "@/modules/rebalance/components/advisor-card";
import { useSettings } from "@/modules/settings/utils/settings";
import { gainPct, invitation, matchesPlan, type Ticket } from "../utils/interest";
import { requestSearch, swapLink, useCircleSearch } from "./search-provider";

const primary = buttonClass({ variant: "primary" });

export function CircleSearch() {
  const { address, signIn, ready } = useSession();
  const { search, stop, status } = useCircleSearch();
  const { nAgent } = useSettings();
  if (env.cluster !== "devnet") return null;
  return (
    <section id="circle-search" className="mb-5 rounded-[20px] border border-cardbd bg-s1 p-5 text-sm">
      <h2 className="mb-2 text-lg font-semibold">AI Circle matching</h2>
      {!address ? (
        <button className={primary} disabled={!ready} onClick={signIn}>
          Connect wallet to find a partner
        </button>
      ) : search ? (
        <div className="flex flex-wrap items-center justify-between gap-3" aria-live="polite">
          <div>
            <b>
              {search.match ? "Potential partner found" : "Searching for a reverse swap"} · {search.from} →{" "}
              {search.to}
            </b>
            <p className="mt-1 text-t2">
              {search.match
                ? `Both sides can review ${money(search.match.usd)}. Settlement depends on the matching round.`
                : `Up to ${money(search.usd)} · Keep this app open until ${new Date(search.expires).toLocaleTimeString()}.`}
            </p>
            {!nAgent && <p className="text-t2">Ring match notifications are off in Settings.</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={buttonClass({})} onClick={() => stop()}>
              Stop search
            </button>
            {search.match && (
              <Link className={primary} href={swapLink(search)}>
                Review swap
              </Link>
            )}
          </div>
        </div>
      ) : (
        <>
          {status && <p role="status">{status}</p>}
          <SearchDraft key={address} owner={address} />
        </>
      )}
    </section>
  );
}

/** Says why the analysis failed when the server told us, instead of one catch-all line. */
function analyzeError(error: unknown) {
  const code = error instanceof Error ? error.message : "";
  if (code === "ai_not_configured") return "AI is not set up on this server.";
  if (code === "ai_busy") return "AI is busy right now. Try again in a minute.";
  return "The AI answer could not be used. Run the analysis again.";
}

function SearchDraft({ owner }: { owner: string }) {
  const { signInterest } = useSession();
  const { join } = useCircleSearch();
  const { target, balances, priceOf } = usePortfolio();
  const { rows, plan, blocked, trigger, due } = useRebalanceReview();
  const { market, loading } = useMarketRead(rows, priceOf);
  const history = useFetchActivity(owner);
  const analyze = useMutation({
    mutationFn: async () => {
      const facts = adviceFacts({ target, rows, plan, market, review: trigger, untracked: [] }, []);
      const holdings = facts.holdings.map((h) => ({
        ...h,
        estimatedGainPct: gainPct(history.data ?? [], h.symbol, balances[h.symbol] ?? 0, priceOf(h.symbol)),
      }));
      const reply = await askAi({ ...facts, holdings, circleSearch: true });
      return { reply, holdings, allocation: JSON.stringify(target) };
    },
  });
  const start = useMutation({
    mutationFn: async (ticket: Ticket) => {
      if (!signInterest || Date.now() >= ticket.expires) throw new Error("Refresh the analysis first.");
      const bytes = await signInterest(new TextEncoder().encode(invitation(ticket))).catch(() => {
        throw new Error("The wallet message was not signed.");
      });
      const signature = btoa(String.fromCharCode(...bytes));
      const response = await requestSearch({ action: "join", owner, ticket: ticket.id, signature });
      join({ ...ticket, ...response });
    },
  });
  if (blocked) return <p>{blocked}</p>;
  if (!due)
    return (
      <p className="text-t2">
        Search opens when an asset drifts over 5 points or a quarterly rebalance is due.{" "}
        <Link className="underline" href="/rebalance">
          Review allocation
        </Link>
      </p>
    );
  const result = analyze.data;
  const ticket = result?.reply.ticket;
  const current = result?.allocation === JSON.stringify(target) && ticket && matchesPlan(ticket, plan.orders);
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-t2">
        AI reviews your weights, estimated gains from recorded swaps and market data to pick a pair. Your
        wallet address stays out of the AI request.
      </p>
      {result && (
        <div className="space-y-1" aria-live="polite">
          <b>{result.reply.headline}</b>
          {result.reply.reasons.map((reason) => (
            <p className="text-t2" key={reason}>
              {reason}
            </p>
          ))}
          {result.reply.caution && <p>{result.reply.caution}</p>}
          {ticket && current && (
            <>
              <p className="mt-3 font-semibold">
                {ticket.from} → {ticket.to} · up to {money(ticket.usd)}
              </p>
              {result.holdings
                .filter((h) => h.symbol !== "USDC" && [ticket.from, ticket.to].includes(h.symbol))
                .map((h) => (
                  <p key={h.symbol}>
                    {h.symbol} · {h.nowPct}% → {h.targetPct}% ·{" "}
                    {h.estimatedGainPct == null
                      ? "Cost basis unavailable"
                      : "Est. P/L " + pct(h.estimatedGainPct)}
                  </p>
                ))}
              <p className="text-xs text-t2">
                Sign a message to search for 5 minutes. Both participants can see the pair and shared amount.
                Swaps need separate approval.
              </p>
            </>
          )}
          {ticket && !current && <p>Your allocation changed. Refresh the analysis.</p>}
          {!ticket && <p>No pair selected for this review.</p>}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {ticket && current && (
          <button
            className={primary}
            disabled={start.isPending || analyze.isPending}
            onClick={() => start.mutate(ticket)}
          >
            {start.isPending ? "Confirm in wallet…" : "Find a partner"}
          </button>
        )}
        <button
          className={result ? buttonClass({}) : primary}
          disabled={analyze.isPending || start.isPending || loading || history.isPending}
          onClick={() => {
            start.reset();
            analyze.mutate();
          }}
        >
          {analyze.isPending
            ? "Analyzing…"
            : loading || history.isPending
              ? "Reading market data…"
              : result
                ? "Refresh analysis"
                : "Analyze my allocation"}
        </button>
      </div>
      {analyze.isError && <p role="alert">{analyzeError(analyze.error)}</p>}
      {start.isError && (
        <p role="alert">
          {start.error.message || "Search could not start."} Refresh the analysis and try again.
        </p>
      )}
    </div>
  );
}
