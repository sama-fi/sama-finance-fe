import { onGet } from "@/services/api";
import { shortAddress } from "@/lib/format";
import type { PlacedOrder } from "@/modules/order/utils/place";
import type { Landing, Leg, MatchRun, MatchSpec, Phase, Result, RunState } from "@/modules/match/types/match";

export type MatchSnapshot = {
  run: MatchRun | null;
  /** Live state while the round is running. */
  state: RunState | null;
  /** Set once the round has finished. */
  result: Result | null;
  /** The person has opened or dismissed the finished result, so the call to action can go back to normal. */
  seen: boolean;
};

const IDLE: MatchSnapshot = { run: null, state: null, result: null, seen: false };
const GIVE_UP_AFTER_CLOSE_S = 180;

type Fill = { sig: string; ts: number; give_ui: number; receive_ui: number; usd: number; circle: string; counterparties: Array<{ owner: string; bot: boolean }> };
type Peer = { owner: string; bot: boolean; symbol: string; units: number };
type OrderRow = { order: string; status: string; peers?: Peer[]; round?: number; batch_state?: string; closes_at?: number; fill: Fill | null };

/**
 * Follows the orders that were really placed on the SAMA program. The round, the seal, the price post and the ring
 * all come from the indexer reading devnet; the clock only drives the countdown. Nothing is simulated.
 */
export class MatchStore {
  private listeners = new Set<() => void>();
  private snap: MatchSnapshot = IDLE;
  private placed: PlacedOrder[] = [];
  private rows = new Map<string, OrderRow>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private finished = false;

  constructor(private readonly onFinish: (result: Result, run: MatchRun) => void) {}

  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  };

  getSnapshot = (): MatchSnapshot => this.snap;
  getServerSnapshot = (): MatchSnapshot => IDLE;

  private emit(next: MatchSnapshot) {
    this.snap = next;
    this.listeners.forEach((l) => l());
  }

  start(spec: MatchSpec, opts: { placed?: PlacedOrder[] } = {}) {
    if (!opts.placed?.length) throw new Error("Nothing was placed on chain.");
    clearInterval(this.timer);
    this.finished = false;
    this.placed = opts.placed;
    this.rows.clear();
    this.seen.clear();
    const now = Date.now();
    const closesAt = Math.max(...this.placed.map((p) => p.closesAtSec)) * 1000;
    const swap = spec.kind === "swap";
    const legs: Leg[] = swap
      ? [{ side: "sell", symbol: spec.from, units: spec.amount, usd: spec.amount * (spec.priceTo * spec.rate), circleName: spec.circleName, circleId: spec.circleId, share: 1, landings: [], orders: 1, foundAt: 0 }]
      : spec.trades.map((t) => ({ ...t, share: 1, landings: [], orders: 1, foundAt: 0 }));
    const run: MatchRun = {
      id: this.placed[0]!.order, spec, outcome: "full", legs, round: this.placed[0]!.round, waitMinutes: Math.max(1, Math.ceil((closesAt - now) / 60000)),
      startedAt: now, matchEnd: (closesAt - now) / 1000, settleFor: 10, failAt: 1e9, end: (closesAt - now) / 1000 + 10, move: 0,
    };
    this.emit({ run, state: this.stateAt(run, now), result: null, seen: false });
    void this.poll();
    this.timer = setInterval(() => void this.poll(), 2500);
  }

  private async poll() {
    const run = this.snap.run;
    if (!run || this.finished) return;
    try {
      const res = await onGet<{ items: OrderRow[] }>("/idx/orders", { params: { pks: this.placed.map((p) => p.order).join(",") } });
      if (this.finished || this.snap.run?.id !== run.id) return;
      for (const r of res.data.items) this.rows.set(r.order, r);
    } catch {
      /* the indexer is briefly unreachable: keep the last view */
    }
    if (this.finished || this.snap.run?.id !== run.id) return;
    const now = Date.now();
    if (run.spec.kind === "swap") {
      const landings = this.landingsFor(run, now);
      const next: MatchRun = { ...run, legs: run.legs.map((l, i) => (i === 0 ? { ...l, landings } : l)) };
      this.snap = { ...this.snap, run: next };
    }
    const rows = this.placed.map((p) => this.rows.get(p.order));
    const filled = rows.filter((r) => r?.status === "filled");
    const closesAt = Math.max(...this.placed.map((p) => p.closesAtSec)) * 1000;
    const dead = rows.map((r, i) => !!r && r.status !== "filled" && ((r.batch_state === "settled" || r.batch_state === "rejected") || now > closesAt + GIVE_UP_AFTER_CLOSE_S * 1000) && !!this.placed[i]);
    if (filled.length === this.placed.length || (filled.length + dead.filter(Boolean).length === this.placed.length && dead.some(Boolean))) {
      this.finish(run, now);
      return;
    }
    this.emit({ ...this.snap, state: this.stateAt(run, now) });
  }

  private seen = new Map<string, number>();

  /** Other people's real orders in this round, arriving as the indexer sees them; once the ring settles, the wallets it actually settled with. */
  private landingsFor(run: MatchRun, now: number): Landing[] {
    const row = this.rows.get(this.placed[0]!.order);
    const t = (now - run.startedAt) / 1000;
    if (row?.fill) return row.fill.counterparties.map((w, i) => ({ units: row.fill!.give_ui, at: this.seen.get(w.owner) ?? t, wallet: shortAddress(w.owner, 4, 4), agent: w.bot, angle: i * 40 }));
    return (row?.peers ?? []).map((p, i) => {
      if (!this.seen.has(p.owner)) this.seen.set(p.owner, t);
      return { units: p.units, at: this.seen.get(p.owner)! + 1.15, wallet: shortAddress(p.owner, 4, 4), agent: p.bot, angle: i * 40, pending: true };
    });
  }

  private stateAt(run: MatchRun, now: number): RunState {
    const closesAt = Math.max(...this.placed.map((p) => p.closesAtSec)) * 1000;
    const rows = this.placed.map((p) => this.rows.get(p.order));
    const any = rows.some((r) => r?.status === "filled");
    const t = (now - run.startedAt) / 1000;
    const phase: Phase = any ? "settle" : now < closesAt ? "find" : "match";
    const total = run.spec.kind === "swap" ? run.spec.amount : run.spec.total;
    const matched = this.matchedAmount(run);
    return { t, phase, matched, total, secondsLeft: Math.max(0, (closesAt - now) / 1000), legs: run.legs.map((l) => ({ matched: this.legMatched(l) })) };
  }

  private legMatched(l: Leg): number {
    let sum = 0;
    this.placed.forEach((p) => {
      const f = this.rows.get(p.order)?.fill;
      if (!f) return;
      if (l.side === "sell" && p.from === l.symbol) sum += f.give_ui;
      if (l.side === "buy" && p.to === l.symbol) sum += f.receive_ui;
    });
    return Math.min(l.units, sum);
  }

  private matchedAmount(run: MatchRun): number {
    if (run.spec.kind === "swap") return run.legs.length ? this.legMatched(run.legs[0]!) : 0;
    const f = this.placed.reduce((s, p) => s + (this.rows.get(p.order)?.fill?.usd ?? 0), 0);
    return Math.min(run.spec.total, f);
  }

  private finish(run: MatchRun, now: number) {
    this.finished = true;
    clearInterval(this.timer);
    const fills: Array<{ p: PlacedOrder; f: Fill }> = this.placed.flatMap((p) => {
      const f = this.rows.get(p.order)?.fill;
      return f ? [{ p, f }] : [];
    });
    const t = (now - run.startedAt) / 1000;
    const expected = run.spec.kind === "rebalance" ? run.spec.expectedOrders : 1;
    const all = fills.length === expected;
    const outcome = fills.length === 0 ? "failed" : all ? "full" : "partial";
    const landings: Landing[] = fills.flatMap(({ f }) => f.counterparties.map((w, i) => ({ units: f.give_ui, at: t, wallet: shortAddress(w.owner, 4, 4), agent: w.bot, angle: i * 40 })));
    const finalRun: MatchRun = { ...run, outcome, end: t, matchEnd: t, legs: run.spec.kind === "swap" ? run.legs.map((l, i) => (i === 0 ? { ...l, landings } : l)) : run.legs };
    let result: Result;
    if (run.spec.kind === "swap") {
      const f = fills[0]?.f;
      result = {
        kind: "swap", outcome, from: run.spec.from, to: run.spec.to, amount: run.spec.amount, matchedUnits: f?.give_ui ?? 0, returnedUnits: f ? 0 : run.spec.amount, received: f?.receive_ui ?? 0,
        matchedPct: f ? 100 : 0, minReceive: run.spec.minReceive, spent: f?.give_ui ?? 0, fills: landings, circleName: run.spec.circleName, circleId: f?.circle ?? run.spec.circleId,
        headline: f ? `Swapped ${run.spec.from} for ${run.spec.to}` : "Swap ended without a confirmed fill",
      };
    } else {
      const usd = fills.reduce((s, x) => s + x.f.usd, 0);
      result = {
        kind: "rebalance", outcome, matchedUsd: usd, total: run.spec.total, matchedPct: run.spec.total ? Math.min(100, (usd / run.spec.total) * 100) : 0, minAfter: run.spec.minAfter,
        legs: run.legs.map((l) => ({ ...l, share: l.units ? this.legMatched(l) / l.units : 0 })), deltas: {},
        headline: all ? `Rebalanced with ${fills.length} trade${fills.length > 1 ? "s" : ""}` : fills.length ? "Part of the rebalance settled" : "Rebalance ended without a confirmed fill",
      };
    }
    this.emit({ run: finalRun, state: { ...this.stateAt(finalRun, now), phase: outcome === "failed" ? "failed" : "done", matched: result.kind === "swap" ? result.matchedUnits : result.matchedUsd }, result, seen: false });
    this.onFinish(result, finalRun);
  }

  clear() {
    clearInterval(this.timer);
    this.finished = true;
    this.placed = [];
    this.emit(IDLE);
  }

  markSeen() {
    if (this.snap.result) this.emit({ ...this.snap, seen: true });
  }

  get retrying() {
    return false;
  }
}
