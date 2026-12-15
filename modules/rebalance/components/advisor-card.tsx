"use client";

import { useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons/icon";
import { Badge, type Tone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PillButton } from "@/modules/trade/components/trade-layout";
import type { Target } from "@/modules/portfolio/types/portfolio";
import {
  adviceFacts,
  type AdviceFacts,
  type AdvisorInput,
  type Insight,
  advise,
} from "@/modules/rebalance/utils/advisor";
import { cx } from "@/utils/cx";

type AiReply = {
  ticket?: import("@/modules/circles/utils/interest").Ticket;
  verdict: "rebalance_now" | "wait" | "adjust_target" | "add_cash";
  headline: string;
  reasons: string[];
  caution: string | null;
  target: Record<string, number> | null;
  model: string;
};

const VERDICT: Record<AiReply["verdict"], { label: string; tone: Tone }> = {
  rebalance_now: { label: "Rebalance", tone: "warn" },
  wait: { label: "Wait", tone: "busy" },
  adjust_target: { label: "Adjust target", tone: "steady" },
  add_cash: { label: "Add USDC", tone: "warn" },
};

const DOT: Record<Insight["level"], string> = { good: "bg-pos", info: "bg-t3", warn: "bg-warn" };

const NOTE: Record<string, string> = {
  ai_not_configured: "AI advice is not switched on for this server. The advice here still applies.",
  rate_limited: "Too many requests. Try again in a minute.",
  ai_busy: "The AI is busy right now. Try again shortly.",
};

export async function askAi(facts: AdviceFacts): Promise<AiReply> {
  const res = await fetch("/api/rebalance/advice", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(facts),
  });
  const body = (await res.json().catch(() => ({}))) as Partial<AiReply> & { error?: string };
  if (!res.ok) throw new Error(body.error ?? "ai_error");
  return body as AiReply;
}

type Props = {
  input: AdvisorInput;
  marketLoading?: boolean;
  /** Narrow column: the market data is listed per stock instead of as a wide table. */
  compact?: boolean;
  onApplyTarget: (t: Target) => void;
  onReview: () => void;
};

const solid =
  "h-9 rounded-full bg-ac px-4 text-[13px] font-semibold whitespace-nowrap text-acink transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac disabled:opacity-60";
const quiet =
  "h-9 rounded-full bg-field px-4 text-[13px] font-semibold whitespace-nowrap text-t1 transition hover:bg-hov focus-visible:outline-2 focus-visible:outline-ac disabled:opacity-60";

/**
 * One recommendation first, in full: the one that matters most, with the button that acts on it and the AI beside it.
 * The other notes wait behind one line. There is a single box (the card); everything inside is text and dividers.
 */
export function AdvisorCard({ input, marketLoading, compact, onApplyTarget, onReview }: Props) {
  const [more, setMore] = useState(false);
  const [data, setData] = useState(false);
  const insights = useMemo(() => advise(input), [input]);
  const facts = useMemo(() => adviceFacts(input, insights), [input, insights]);
  const key = useMemo(() => JSON.stringify(facts), [facts]);
  const [answer, setAnswer] = useState<{ key: string; reply: AiReply } | null>(null);
  const ask = useMutation({
    mutationFn: () => askAi(facts),
    onSuccess: (reply) => setAnswer({ key, reply }),
  });
  const fresh = answer?.key === key ? answer.reply : null;
  const error = ask.isError
    ? (NOTE[ask.error.message] ?? "The AI could not answer. The advice here still applies.")
    : null;
  const empty = input.plan.portfolioUsd <= 0;

  const hero =
    (input.review && insights.find((i) => i.id === "status")) ||
    insights.find((i) => i.level === "warn") ||
    insights[0];
  const rest = insights.filter((i) => i !== hero);
  const act = (i: Insight) => (i.action!.kind === "setTarget" ? onApplyTarget(i.action!.target) : onReview());

  return (
    <Card className={cx("p-4!", !compact && "mt-4")}>
      <div className="flex items-baseline justify-between gap-3">
        <b className="text-sm font-semibold">Smart advice</b>
        <span className="text-xs text-t3">From your wallet</span>
      </div>

      <div className={cx("mt-2.5 flex gap-2.5", compact ? "flex-col" : "flex-wrap items-center gap-x-4")}>
        {hero && (
          <div className={cx("flex items-start gap-2", !compact && "min-w-[220px] flex-1")}>
            <i className={cx("mt-[7px] size-2 shrink-0 rounded-full", DOT[hero.level])} aria-hidden="true" />
            <div className="min-w-0">
              <h3 className="text-[15px] leading-snug font-semibold">{hero.title}</h3>
              <p className="text-[13px] leading-snug text-t2">{hero.detail}</p>
            </div>
          </div>
        )}
        <div className={cx("flex gap-2", !compact && "shrink-0")}>
          {hero?.action && (
            <button type="button" className={solid} onClick={() => act(hero)}>
              {hero.action.label}
            </button>
          )}
          {!empty && !fresh && (
            <button
              type="button"
              className={hero?.action ? quiet : solid}
              disabled={ask.isPending}
              onClick={() => ask.mutate()}
              title="Reads your holdings, prices and company figures, then explains the plan. It never sees your address."
            >
              {ask.isPending ? "Thinking…" : error ? "Try again" : "Ask AI"}
            </button>
          )}
        </div>
      </div>
      {error && <p className="mt-2 text-xs text-t3">{error}</p>}

      {fresh && (
        <div className="mt-3 flex flex-col gap-2.5 border-t border-cardbd pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={VERDICT[fresh.verdict].tone}>{VERDICT[fresh.verdict].label}</Badge>
            <b className="text-sm font-semibold">{fresh.headline}</b>
          </div>
          <ul className="flex list-disc flex-col gap-1 pl-4 text-[13px] leading-snug text-t2">
            {fresh.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          {!input.review && fresh.target && (
            <AiTarget
              current={input.target}
              next={fresh.target}
              onApply={() => onApplyTarget(fresh.target!)}
            />
          )}
          {fresh.caution && <p className="text-xs text-t3">{fresh.caution}</p>}
          <p className="text-[11.5px] text-t3">
            AI analysis can be wrong. Check the order amounts before signing.
          </p>
        </div>
      )}

      {(rest.length > 0 || !empty) && (
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-cardbd pt-2.5">
          {rest.length > 0 && (
            <button
              type="button"
              aria-expanded={more}
              onClick={() => setMore((v) => !v)}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-t2 transition hover:text-t1 focus-visible:outline-2 focus-visible:outline-ac"
            >
              {rest.length} more note{rest.length > 1 ? "s" : ""}
              <Icon name="chev-down" size={14} className={cx("transition-transform", more && "rotate-180")} />
            </button>
          )}
          {!empty && (
            <button
              type="button"
              aria-expanded={data}
              onClick={() => setData((v) => !v)}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-t2 transition hover:text-t1 focus-visible:outline-2 focus-visible:outline-ac"
            >
              Market data
              <Icon name="chev-down" size={14} className={cx("transition-transform", data && "rotate-180")} />
            </button>
          )}
        </div>
      )}

      {more && (
        <section className="mt-3 border-t border-cardbd pt-3">
          <h4 className="mb-3 text-[13px] font-semibold">More notes</h4>
          <ul className="flex flex-col gap-4">
            {rest.map((i) => (
              <li key={i.id} className="flex items-start gap-2">
                <i className={cx("mt-[7px] size-2 shrink-0 rounded-full", DOT[i.level])} aria-hidden="true" />
                <div className="min-w-0">
                  <b className="text-[13px] font-semibold">{i.title}</b>
                  <p className="text-[13px] leading-snug text-t2">{i.detail}</p>
                  {i.action && (
                    <button
                      type="button"
                      onClick={() => act(i)}
                      className="mt-1 text-[13px] font-semibold underline decoration-t3 underline-offset-4 transition hover:decoration-t1 focus-visible:outline-2 focus-visible:outline-ac"
                    >
                      {i.action.label}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {data && (
        <section className="mt-3 border-t border-cardbd pt-3">
          <h4 className="mb-3 text-[13px] font-semibold">Market data</h4>
          {compact ? <MarketList input={input} /> : <MarketTable input={input} loading={!!marketLoading} />}
        </section>
      )}
    </Card>
  );
}

const TREND: Record<string, { label: string; cls: string }> = {
  up: { label: "Up", cls: "text-pos" },
  down: { label: "Down", cls: "text-warn" },
  range: { label: "Range", cls: "text-t2" },
};
const dash = "–";
const pct = (n: number | null | undefined, sign = false) =>
  n == null ? dash : `${sign && n > 0 ? "+" : ""}${Math.round(n * 10) / 10}%`;

/** The numbers behind the advice, per stock: trend and momentum from the price history, risk share, and the company's reported figures. */
function MarketTable({ input, loading }: { input: AdvisorInput; loading: boolean }) {
  const market = input.market;
  const rows = input.rows.filter((r) => r.symbol !== "USDC" && market?.assets[r.symbol]);
  if (!market || !rows.length)
    return (
      <p className="mt-2 text-xs text-t3">
        {loading ? "Reading prices and company figures…" : "No price history yet."}
      </p>
    );
  return (
    <div className="mt-2.5">
      <div className="mb-1.5 text-[11.5px] text-t3">
        {market.risk
          ? `Average correlation ${(Math.round(market.risk.avgCorr * 100) / 100).toFixed(2)}`
          : "Daily prices, 1 year"}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-xs tabular-nums">
          <thead className="text-t3">
            <tr>
              {["Stock", "Trend", "RSI", "30d", "Risk", "P/E", "Rev. growth"].map((h) => (
                <th key={h} className="pb-1.5 font-medium last:text-right">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const a = market.assets[r.symbol]!;
              const t = a.tech;
              const pe = a.fund?.epsDiluted && a.fund.epsDiluted > 0 ? a.price / a.fund.epsDiluted : null;
              return (
                <tr key={r.symbol} className="border-t border-cardbd/60">
                  <td className="py-1.5 font-medium">{r.symbol}</td>
                  <td className={cx("py-1.5", t ? TREND[t.trend]!.cls : "text-t3")}>
                    {t ? TREND[t.trend]!.label : dash}
                  </td>
                  <td className="py-1.5">{t?.rsi14 != null ? Math.round(t.rsi14) : dash}</td>
                  <td className="py-1.5">{pct(t?.mom30Pct, true)}</td>
                  <td className="py-1.5">
                    {market.risk?.share[r.symbol] != null ? pct(market.risk.share[r.symbol]! * 100) : dash}
                  </td>
                  <td className="py-1.5">{pe != null ? Math.round(pe * 10) / 10 : dash}</td>
                  <td className="py-1.5 text-right">{pct(a.fund?.revenueGrowthPct, true)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11.5px] text-t3">
        Prices: CoinGecko via SAMA. P/E and growth: the company&apos;s latest annual report (SEC); a dash
        means none, as for funds. Not a forecast.
      </p>
    </div>
  );
}

/** The same numbers as the table, one block per stock with a label over every value, for a narrow column. */
function MarketList({ input }: { input: AdvisorInput }) {
  const market = input.market;
  const rows = input.rows.filter((r) => r.symbol !== "USDC" && market?.assets[r.symbol]);
  if (!market || !rows.length) return <p className="text-xs text-t3">No price history yet.</p>;
  return (
    <div>
      <ul className="flex flex-col divide-y divide-cardbd/60">
        {rows.map((r) => {
          const a = market.assets[r.symbol]!;
          const t = a.tech;
          const pe = a.fund?.epsDiluted && a.fund.epsDiluted > 0 ? a.price / a.fund.epsDiluted : null;
          const cells: Array<[string, string]> = [
            ["RSI", t?.rsi14 != null ? String(Math.round(t.rsi14)) : dash],
            ["30 days", pct(t?.mom30Pct, true)],
            [
              "Risk share",
              market.risk?.share[r.symbol] != null ? pct(market.risk.share[r.symbol]! * 100) : dash,
            ],
            ["P/E", pe != null ? String(Math.round(pe * 10) / 10) : dash],
            ["Revenue", pct(a.fund?.revenueGrowthPct, true)],
          ];
          return (
            <li key={r.symbol} className="py-3 first:pt-0">
              <div className="flex items-baseline justify-between">
                <b className="text-sm font-semibold">{r.symbol}</b>
                <span className={cx("text-xs font-medium", t ? TREND[t.trend]!.cls : "text-t3")}>
                  {t ? TREND[t.trend]!.label : dash}
                </span>
              </div>
              <dl className="mt-2 grid grid-cols-5 gap-2">
                {cells.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[11px] text-t3">{k}</dt>
                    <dd className="mt-0.5 text-[13px] font-medium tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>
      <p className="mt-1 text-[11.5px] leading-snug text-t3">
        Prices: CoinGecko. P/E and revenue growth: latest annual report (SEC); a dash means no data. Not a
        forecast.
      </p>
    </div>
  );
}

/** The AI's suggested target next to the current one, with one button to put it into the draft. */
function AiTarget({
  current,
  next,
  onApply,
}: {
  current: Target;
  next: Record<string, number>;
  onApply: () => void;
}) {
  const rows = Object.keys(next).filter((k) => next[k] !== (Number(current[k]) || 0));
  return (
    <div className="flex flex-col gap-2">
      <b className="text-[13px] font-medium">AI suggests this target</b>
      <ul className="flex flex-col gap-1 text-[13px] tabular-nums">
        {rows.map((k) => (
          <li key={k} className="flex items-baseline justify-between">
            <span>{k}</span>
            <span className="text-t2">
              {Number(current[k]) || 0}% <span className="text-t3">to</span>{" "}
              <b className="font-semibold text-t1">{next[k]}%</b>
            </span>
          </li>
        ))}
      </ul>
      <div>
        <PillButton onClick={onApply}>Use this target</PillButton>
      </div>
      <p className="text-[11.5px] text-t3">
        Nothing is traded until you sign. You can still change the target afterwards.
      </p>
    </div>
  );
}
