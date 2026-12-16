import {
  breakdown,
  outcomeOf,
  validExecution,
  type Execution,
  type OrderExecution,
  type RouteReceipt,
} from "./execution";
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
const DELAY_NOTICE_AFTER_CLOSE_S = 180;

type Fill = {
  sig: string;
  ts: number;
  give_ui: number;
  receive_ui: number;
  usd: number;
  circle: string;
  counterparties: Array<{ owner: string; bot: boolean; give_ui?: number }>;
};
type Peer = { owner: string; bot: boolean; symbol: string; units: number };
type OrderRow = {
  execution?: Execution;
  order: string;
  status: string;
  peers?: Peer[];
  round?: number;
  batch_state?: string;
  closes_at?: number;
  fill: Fill | null;
};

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
  private polling: string | null = null;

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
      ? [
          {
            side: "sell",
            symbol: spec.from,
            units: spec.amount,
            usd: spec.amount * (spec.priceTo * spec.rate),
            circleName: spec.circleName,
            circleId: spec.circleId,
            share: 1,
            landings: [],
            orders: 1,
            foundAt: 0,
          },
        ]
      : spec.trades.map((t) => ({ ...t, share: 1, landings: [], orders: 1, foundAt: 0 }));
    const run: MatchRun = {
      id: this.placed[0]!.order,
      spec,
      outcome: "full",
      legs,
      round: this.placed[0]!.round,
      waitMinutes: Math.max(1, Math.ceil((closesAt - now) / 60000)),
      startedAt: now,
      matchEnd: (closesAt - now) / 1000,
      settleFor: 10,
      failAt: 1e9,
      end: (closesAt - now) / 1000 + 10,
      move: 0,
    };
    this.emit({ run, state: this.stateAt(run, now), result: null, seen: false });
    void this.poll();
    this.timer = setInterval(() => void this.poll(), 2500);
  }

  private async poll() {
    const run = this.snap.run;
    if (!run || this.finished) return;
    if (this.polling === run.id) return;
    this.polling = run.id;
    try {
      for (let i = 0; i < this.placed.length; i += 12) {
        const page = this.placed.slice(i, i + 12);
        const res = await onGet<{ items: OrderRow[] }>("/idx/orders", {
          params: { pks: page.map((p) => p.order).join(",") },
        });
        if (this.finished || this.snap.run?.id !== run.id) return;
        for (const r of res.data.items) {
          const p = page.find((x) => x.order === r.order);
          if (!p) continue;
          if (r.round !== p.round || !validExecution(p, r.execution)) {
            console.warn("[match] order row rejected", {
              order: r.order,
              rowRound: r.round,
              placedRound: p.round,
              valid: validExecution(p, r.execution),
              execution: r.execution,
            });
            continue;
          }
          const e = r.execution;
          if (e.final && e.status !== "filled" && r.batch_state !== "settled" && r.batch_state !== "rejected")
            continue;
          const sold =
            p.amount * (Number(BigInt(e.sell_atoms) - BigInt(e.remaining_atoms)) / Number(e.sell_atoms));
          const fill = e.fills.length
            ? {
                sig: e.fills[0]!.sig,
                ts: r.fill?.ts ?? 0,
                give_ui: sold,
                receive_ui: Number(e.received_atoms) / 10 ** p.buyDecimals,
                usd: ((p.usd ?? 0) * sold) / p.amount,
                circle: r.fill?.circle ?? "",
                counterparties: e.fills.map((f) => ({
                  owner: f.supplier,
                  bot: f.bot,
                  give_ui: (p.amount * Number(f.give)) / Number(e.sell_atoms),
                })),
              }
            : null;
          this.rows.set(r.order, { ...r, execution: e, fill });
        }
      }
    } catch {
      // Missing evidence is never an unfilled order. Keep polling without offering a second swap.
    } finally {
      if (this.polling === run.id) this.polling = null;
    }
    if (this.finished || this.snap.run?.id !== run.id) return;
    const now = Date.now();
    const current =
      run.spec.kind === "swap"
        ? { ...run, legs: run.legs.map((l, i) => (i ? l : { ...l, landings: this.landingsFor(run, now) })) }
        : run;
    const executions = this.placed.flatMap((placed) => {
      const execution = this.rows.get(placed.order)?.execution;
      return execution ? [{ placed, execution }] : [];
    });
    const outcome = outcomeOf(executions, run.spec.kind === "swap" ? 1 : run.spec.expectedOrders);
    if (executions.length === this.placed.length && outcome) {
      this.finish(current, now, executions, outcome);
      return;
    }
    this.emit({ ...this.snap, run: current, state: this.stateAt(current, now) });
  }

  updateRoute = (order: string, route: RouteReceipt) => {
    const result = this.snap.result;
    if (!result) return;
    const executions = result.executions.map((x) => {
      if (
        x.placed.order !== order ||
        x.route?.status === "confirmed" ||
        (x.route?.status === "pending" && x.route.signature !== route.signature)
      )
        return x;
      return { ...x, route };
    });
    this.emit({ ...this.snap, result: { ...result, executions } });
  };

  private seen = new Map<string, number>();

  /** Other people's real orders in this round, arriving as the indexer sees them; once the ring settles, the wallets it actually settled with. */
  private landingsFor(run: MatchRun, now: number): Landing[] {
    const row = this.rows.get(this.placed[0]!.order);
    const t = (now - run.startedAt) / 1000;
    if (row?.fill)
      return row.fill.counterparties.map((w, i) => ({
        units: w.give_ui ?? row.fill!.give_ui,
        at: this.seen.get(w.owner) ?? t,
        wallet: shortAddress(w.owner, 4, 4),
        angle: i * 40,
      }));
    return (row?.peers ?? []).map((p, i) => {
      if (!this.seen.has(p.owner)) this.seen.set(p.owner, t);
      return {
        units: p.units,
        at: this.seen.get(p.owner)! + 1.15,
        wallet: shortAddress(p.owner, 4, 4),
        angle: i * 40,
        pending: true,
      };
    });
  }

  private stateAt(run: MatchRun, now: number): RunState {
    const closesAt = Math.max(...this.placed.map((p) => p.closesAtSec)) * 1000;
    const rows = this.placed.map((p) => this.rows.get(p.order));
    const any = rows.some((r) => !!r?.fill);
    const t = (now - run.startedAt) / 1000;
    const phase: Phase = any ? "settle" : now < closesAt ? "find" : "match";
    const total = run.spec.kind === "swap" ? run.spec.amount : run.spec.total;
    const matched = this.matchedAmount(run);
    return {
      t,
      phase,
      matched,
      total,
      delayed: now > closesAt + DELAY_NOTICE_AFTER_CLOSE_S * 1000,
      secondsLeft: Math.max(0, (closesAt - now) / 1000),
      legs: run.legs.map((l) => ({ matched: this.legMatched(l) })),
    };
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

  private finish(
    run: MatchRun,
    now: number,
    executions: OrderExecution[],
    outcome: "none" | "full" | "partial",
  ) {
    this.finished = true;
    clearInterval(this.timer);
    const fills: Array<{ p: PlacedOrder; f: Fill }> = this.placed.flatMap((p) => {
      const f = this.rows.get(p.order)?.fill;
      return f ? [{ p, f }] : [];
    });
    const t = (now - run.startedAt) / 1000;
    const all = outcome === "full";
    const landings = this.landingsFor(run, now).filter((l) => !l.pending);
    const finalRun: MatchRun = {
      ...run,
      outcome,
      end: t,
      matchEnd: t,
      legs: run.spec.kind === "swap" ? run.legs.map((l, i) => (i === 0 ? { ...l, landings } : l)) : run.legs,
    };
    let result: Result;
    if (run.spec.kind === "swap") {
      const f = fills[0]?.f;
      const { placed, execution } = executions[0]!;
      const returnedUnits =
        placed.amount * (Number(execution.remaining_atoms) / Number(execution.sell_atoms));
      result = {
        kind: "swap",
        outcome,
        executions,
        from: run.spec.from,
        to: run.spec.to,
        amount: placed.amount,
        matchedUnits: f?.give_ui ?? 0,
        returnedUnits,
        received: f?.receive_ui ?? 0,
        matchedPct: ((f?.give_ui ?? 0) / placed.amount) * 100,
        minReceive: run.spec.minReceive,
        spent: f?.give_ui ?? 0,
        fills: landings,
        circleName: run.spec.circleName,
        circleId: f?.circle ?? run.spec.circleId,
        headline:
          outcome === "partial"
            ? "Part of your swap matched"
            : f
              ? `Swapped ${run.spec.from} for ${run.spec.to}`
              : "No match this round",
      };
    } else {
      const { total, sama, provider } = breakdown(executions);
      const usd = sama + provider;
      result = {
        kind: "rebalance",
        outcome,
        executions,
        matchedUsd: usd,
        total,
        matchedPct: total ? Math.min(100, (usd / total) * 100) : 0,
        minAfter: run.spec.minAfter,
        legs: run.legs.map((l) => ({ ...l, share: l.units ? this.legMatched(l) / l.units : 0 })),
        deltas: {},
        headline: all
          ? `${executions.length} order${executions.length > 1 ? "s" : ""} filled`
          : fills.length
            ? "Part of the rebalance settled"
            : "No orders matched this round",
      };
    }
    this.emit({
      run: finalRun,
      state: {
        ...this.stateAt(finalRun, now),
        phase: "done",
        matched: result.kind === "swap" ? result.matchedUnits : result.matchedUsd,
      },
      result,
      seen: false,
    });
    this.onFinish(result, finalRun);
  }

  clear() {
    if (this.snap.result?.executions.some((x) => x.route?.status === "pending")) return;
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
