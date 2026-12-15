"use client";

import { useMutation } from "@tanstack/react-query";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { useAssets } from "@/modules/assets/components/assets-provider";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { parseIntent } from "@/modules/rebalance/utils/assistant-intents";
import { AssistantCardView, type AssistantCard } from "@/modules/rebalance/components/assistant-cards";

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

/** How long a closed recommendation card stays away before it is shown again. */
const REMIND_MS = 3 * 60_000;

type ChatMessage = { role: "user" | "assistant"; content: string; card?: AssistantCard };

export type ChatAnswer = {
  reply: string;
  action?: { kind: "price" | "circles" | "gauge" | "news"; symbol: string | null };
};

/** The card an assistant action shows; price and indicator cards need a token. */
function cardOf(kind: "price" | "circles" | "gauge" | "news", symbol: string | null): AssistantCard | undefined {
  if (kind === "price" || kind === "gauge") return symbol ? { kind, symbol } : undefined;
  return { kind, symbol };
}

export async function askChat(
  facts: AdviceFacts,
  messages: ChatMessage[],
  assets: Array<{ symbol: string; name: string }>,
): Promise<ChatAnswer> {
  const res = await fetch("/api/rebalance/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ facts, messages, assets }),
  });
  const body = (await res.json().catch(() => ({}))) as Partial<ChatAnswer> & { error?: string };
  if (!res.ok || !body.reply) throw new Error(body.error ?? "ai_error");
  return { reply: body.reply, action: body.action };
}

type Props = {
  input: AdvisorInput;
  marketLoading?: boolean;
  /** Narrow column: the market data is listed per stock instead of as a wide table. */
  compact?: boolean;
  /** A bar docked at the bottom of the screen that opens upwards, like a chat box, instead of a card in the page. */
  floating?: boolean;
  /** The same chat as a full screen of its own (used on phones): always open, fills its parent, no minimize. */
  page?: boolean;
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
export function AdvisorCard({ input, marketLoading, compact, floating, page, onApplyTarget, onReview }: Props) {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [data, setData] = useState(false);
  const insights = useMemo(() => advise(input), [input]);
  const facts = useMemo(() => adviceFacts(input, insights), [input, insights]);
  const key = useMemo(() => JSON.stringify(facts), [facts]);
  const [answer, setAnswer] = useState<{ key: string; reply: AiReply } | null>(null);
  const ask = useMutation({
    mutationFn: () => askAi(facts),
    onSuccess: (reply) => {
      setAnswer({ key, reply });
      setOpen(true);
    },
  });
  useEffect(() => {
    if (!floating || !open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [floating, open]);
  const fresh = answer?.key === key ? answer.reply : null;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const chat = useMutation({
    mutationFn: (history: ChatMessage[]) =>
      askChat(
        facts,
        history.map(({ role, content }) => ({ role, content })),
        known.map(({ symbol, name }) => ({ symbol, name })),
      ),
    onSuccess: ({ reply, action }) =>
      setMessages((m) => [
        ...m,
        { role: "assistant", content: reply, card: action ? cardOf(action.kind, action.symbol) : undefined },
      ]),
  });
  const chatEnd = useRef<HTMLDivElement>(null);
  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: "end" });
  }, [messages, chat.isPending, open]);
  const { bySymbol } = useAssets();
  const known = useMemo(
    () => Object.values(bySymbol).map((a) => ({ symbol: a.symbol, label: a.label, name: a.name })),
    [bySymbol],
  );
  const send = (text: string) => {
    const content = text.trim().slice(0, 600);
    if (!content || chat.isPending) return;
    const next: ChatMessage[] = [...messages, { role: "user", content }];
    setDraft("");
    setOpen(true);
    // Lookups the app can answer from its own data (Circles, prices) are shown directly, without the AI.
    const intent = parseIntent(content, known);
    if (intent) {
      // A follow-up without a token ("and the chart?", "the news") means the one just shown; if there is none, the AI
      // reads the conversation and asks or decides.
      const recent = [...messages].reverse().find((m) => m.card?.symbol)?.card?.symbol ?? null;
      const symbol = intent.symbol ?? (intent.kind === "price" || intent.kind === "gauge" ? recent : null);
      const card = cardOf(intent.kind, symbol);
      if (card) {
        const what = {
          circles: symbol ? `Here are the busiest Circles with ${tokenLabel(symbol)}.` : "Here are the busiest Circles.",
          news: symbol ? `Here is the latest ${tokenLabel(symbol)} news.` : "Here is the latest crypto market news.",
          price: `Here is ${symbol ? tokenLabel(symbol) : "the price"}.`,
          gauge: `Here is how the indicators read ${symbol ? tokenLabel(symbol) : ""}.`,
        }[intent.kind];
        setMessages([...next, { role: "assistant", content: what, card }]);
        return;
      }
    }
    setMessages(next);
    chat.mutate(next);
  };
  const lead = input.rows.find((r) => r.symbol !== "USDC")?.symbol;
  const suggestions = [
    "Why rebalance now?",
    "Top Circles",
    lead ? `Price of ${tokenLabel(lead)}` : "Price of NVDAx",
    lead ? `Indicators for ${tokenLabel(lead)}` : "Indicators for NVDAx",
    lead ? `News on ${tokenLabel(lead)}` : "Market news",
    "What is my biggest risk?",
  ];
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

  // Docked to the right edge or open at the bottom, remembered in this browser. Closing the recommendation card only
  // snoozes it: while the advice still asks for something it comes back every REMIND_MS. The key ignores the figures so
  // a price tick does not count as a new recommendation.
  const [side, setSide] = useState({ ready: false, collapsed: false, seen: "", seenAt: 0 });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    try {
      setSide({
        ready: true,
        collapsed: localStorage.getItem("sama-advisor-collapsed") === "1",
        seen: sessionStorage.getItem("sama-advisor-seen") ?? "",
        seenAt: Number(sessionStorage.getItem("sama-advisor-seen-at")) || 0,
      });
    } catch {
      setSide((x) => ({ ...x, ready: true }));
    }
  }, []);
  const heroKey = hero ? `${hero.id}|${hero.title}` : "";
  const markSeen = () => {
    const at = Date.now();
    setSide((x) => ({ ...x, seen: heroKey, seenAt: at }));
    setNow(at);
    try {
      sessionStorage.setItem("sama-advisor-seen", heroKey);
      sessionStorage.setItem("sama-advisor-seen-at", String(at));
    } catch {
      /* private mode: the card may show again, which is harmless */
    }
  };
  const setCollapsed = (collapsed: boolean) => {
    setSide((x) => ({ ...x, collapsed }));
    if (collapsed) setOpen(false);
    try {
      localStorage.setItem("sama-advisor-collapsed", collapsed ? "1" : "0");
    } catch {
      /* not remembered */
    }
  };
  // Only a recommendation that asks for something (a warning, or one with an action) is worth a card.
  const isNew = !!hero && (hero.level === "warn" || !!hero.action) && (heroKey !== side.seen || now - side.seenAt >= REMIND_MS);

  const errorEl = error && <p className="mt-2 text-xs text-t3">{error}</p>;
  const askButton =
    !empty && !fresh ? (
      <button
        type="button"
        className={hero?.action ? quiet : solid}
        disabled={ask.isPending}
        onClick={() => ask.mutate()}
        title="Reads your holdings, prices and company figures, then explains the plan. It never sees your address."
      >
        {ask.isPending ? "Thinking…" : error ? "Try again" : "Ask AI"}
      </button>
    ) : null;
  const details = (
    <>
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
    </>
  );

  if (floating || page) {
    const isOpen = !!page || open;
    const chatError = chat.isError
      ? (NOTE[chat.error.message] ?? "The AI could not answer. The advice above still applies.")
      : null;
    if (!side.ready) return <div className="h-28" aria-hidden="true" />;
    if (side.collapsed && !page)
      return (
        <>
          <div className="h-20" aria-hidden="true" />
          <div className="pointer-events-none fixed right-5 bottom-5 z-40 flex flex-col items-end gap-3 phone:right-4 phone:bottom-24">
            {isNew && hero && (
              <motion.div
                key={heroKey}
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 24 }}
                role="status"
                className="pointer-events-auto w-[min(300px,calc(100vw-2rem))] rounded-2xl border border-cardbd bg-[color-mix(in_srgb,var(--s1)_95%,transparent)] p-3.5 shadow-[0_10px_40px_rgba(0,0,0,.45)] backdrop-blur-xl"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-t3">
                    <i className={cx("size-1.5 rounded-full", DOT[hero.level])} aria-hidden="true" />
                    Smart advice · New
                  </span>
                  <button
                    type="button"
                    aria-label="Dismiss"
                    onClick={markSeen}
                    className="grid size-6 place-items-center rounded-full text-t3 transition hover:bg-hov hover:text-t1"
                  >
                    <Icon name="close" size={14} />
                  </button>
                </div>
                <b className="mt-1.5 block text-[14px] leading-snug">{hero.title}</b>
                <p className="mt-0.5 line-clamp-3 text-[13px] leading-snug text-t2">{hero.detail}</p>
                <div className="mt-3 flex gap-2">
                  {hero.action && (
                    <button
                      type="button"
                      className={solid}
                      onClick={() => {
                        markSeen();
                        act(hero);
                      }}
                    >
                      {hero.action.label}
                    </button>
                  )}
                  <button
                    type="button"
                    className={quiet}
                    onClick={() => {
                      markSeen();
                      setCollapsed(false);
                      setOpen(true);
                    }}
                  >
                    Open
                  </button>
                </div>
              </motion.div>
            )}
            <button
              type="button"
              aria-label={isNew ? "Open Smart advice, new recommendation" : "Open Smart advice"}
              onClick={() => {
                markSeen();
                setCollapsed(false);
              }}
              className="pointer-events-auto relative grid size-12 place-items-center rounded-full border border-cardbd bg-[color-mix(in_srgb,var(--s1)_92%,transparent)] text-t1 shadow-[0_10px_30px_rgba(0,0,0,.45)] backdrop-blur-xl transition hover:bg-hov active:scale-95"
            >
              <Icon name="robot" size={20} />
              {isNew && (
                <span className="absolute top-1 right-1 size-2.5 rounded-full bg-warn ring-2 ring-[var(--s1)]" aria-hidden="true" />
              )}
            </button>
          </div>
        </>
      );
    return (
      <>
        {!page && <div className="h-28" aria-hidden="true" />}
        <div
          className={
            page
              ? "flex h-full min-h-0 flex-col"
              : "pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4 phone:bottom-24"
          }
        >
          <section
            aria-label="Smart advice"
            className={cx(
              page
                ? "flex min-h-0 w-full flex-1 flex-col"
                : "pointer-events-auto w-full max-w-[640px] overflow-hidden rounded-3xl border border-cardbd bg-[color-mix(in_srgb,var(--s1)_92%,transparent)] shadow-[0_10px_40px_rgba(0,0,0,.45)] backdrop-blur-xl",
            )}
          >
            {isOpen && (
              <div
                className={cx(
                  "overflow-y-auto",
                  page ? "min-h-0 flex-1 px-1 pt-1 pb-3" : "max-h-[60dvh] border-b border-cardbd px-4 pt-3 pb-4",
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  {page ? <span /> : <b className="text-sm font-semibold">Smart advice</b>}
                  {!page && (
                    <span className="flex items-center gap-0.5">
                      <button
                        type="button"
                        aria-label="Minimize to the side"
                        title="Minimize to the side"
                        onClick={() => setCollapsed(true)}
                        className="grid size-8 place-items-center rounded-full text-t2 transition hover:bg-hov hover:text-t1"
                      >
                        <Icon name="chev-right" size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label="Close advice"
                        onClick={() => setOpen(false)}
                        className="grid size-8 place-items-center rounded-full text-t2 transition hover:bg-hov hover:text-t1"
                      >
                        <Icon name="close" size={16} />
                      </button>
                    </span>
                  )}
                </div>
                {hero && (
                  <div className="mt-2 flex items-start gap-2">
                    <i className={cx("mt-[7px] size-2 shrink-0 rounded-full", DOT[hero.level])} aria-hidden="true" />
                    <div className="min-w-0">
                      <h3 className="text-[15px] leading-snug font-semibold">{hero.title}</h3>
                      <p className="text-[13px] leading-snug text-t2">{hero.detail}</p>
                      {hero.action && (
                        <button type="button" className={cx(solid, "mt-2")} onClick={() => act(hero)}>
                          {hero.action.label}
                        </button>
                      )}
                    </div>
                  </div>
                )}
                {errorEl}
                {details}
                {!empty && (
                  <div className="mt-3 flex flex-col gap-2.5 border-t border-cardbd pt-3">
                    {messages.length === 0 && (
                      <div className="flex flex-wrap gap-2">
                        {suggestions.map((q) => (
                          <button key={q} type="button" className={quiet} onClick={() => send(q)}>
                            {q}
                          </button>
                        ))}
                        {!fresh && (
                          <button type="button" className={quiet} disabled={ask.isPending} onClick={() => ask.mutate()}>
                            {ask.isPending ? "Thinking…" : "Full analysis"}
                          </button>
                        )}
                      </div>
                    )}
                    {messages.map((m, i) =>
                      m.role === "user" ? (
                        <p key={i} className="ml-auto max-w-[85%] rounded-2xl bg-field px-3 py-2 text-[13px] leading-snug">
                          {m.content}
                        </p>
                      ) : (
                        m.card ? (
                          <div key={i} className="rounded-2xl border border-cardbd bg-field/40 p-3.5">
                            <p className="mb-3 text-[12.5px] leading-snug text-t2">{m.content}</p>
                            <AssistantCardView card={m.card} />
                          </div>
                        ) : (
                          <p key={i} className="max-w-[92%] text-[13px] leading-snug text-t1">
                            {m.content}
                          </p>
                        )
                      ),
                    )}
                    {chat.isPending && <p className="text-[13px] text-t3">Thinking…</p>}
                    {chatError && <p className="text-xs text-t3">{chatError}</p>}
                    {messages.length > 0 && (
                      <p className="text-[11.5px] text-t3">
                        AI can be wrong. It only uses the numbers from your wallet and cannot place orders.
                      </p>
                    )}
                    <div ref={chatEnd} />
                  </div>
                )}
              </div>
            )}
            <div className={cx("flex flex-col gap-2", page ? "pt-1 pb-1" : "px-3 pt-2.5 pb-3")}>
              {!isOpen && hero && (
                <div className="flex items-center gap-2 px-1">
                  <i className={cx("size-2 shrink-0 rounded-full", DOT[hero.level])} aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className="min-w-0 flex-1 truncate text-left text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-ac"
                  >
                    {hero.title}
                    <span className="ml-2 font-normal text-t2 phone:hidden">{hero.detail}</span>
                  </button>
                  {hero.action && (
                    <button type="button" className={solid} onClick={() => act(hero)}>
                      {hero.action.label}
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Minimize to the side"
                    title="Minimize to the side"
                    onClick={() => setCollapsed(true)}
                    className="grid size-8 shrink-0 place-items-center rounded-full text-t2 transition hover:bg-hov hover:text-t1"
                  >
                    <Icon name="chev-right" size={16} />
                  </button>
                </div>
              )}
              <form
                className="flex h-12 items-center gap-2 rounded-full bg-field pr-1.5 pl-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  send(draft);
                }}
              >
                <Icon name="robot" size={18} className="shrink-0 text-t2" />
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onFocus={() => !empty && setOpen(true)}
                  disabled={empty}
                  maxLength={600}
                  aria-label="Ask about your portfolio"
                  placeholder={empty ? "Add funds to ask about your portfolio" : "Ask about your portfolio…"}
                  className="min-w-0 flex-1 bg-transparent text-[14px] text-t1 outline-none placeholder:text-t3"
                />
                <button
                  type="submit"
                  aria-label="Send"
                  disabled={empty || !draft.trim() || chat.isPending}
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-ac text-acink transition hover:opacity-90 active:scale-95 disabled:opacity-40"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 19V5" />
                    <path d="M5 12l7-7 7 7" />
                  </svg>
                </button>
              </form>
            </div>
          </section>
        </div>
      </>
    );
  }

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
          {askButton}
        </div>
      </div>
      {errorEl}
      {details}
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
