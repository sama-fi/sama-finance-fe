import { randomUUID } from "node:crypto";
import type { Candidate, Interest, Ticket } from "./interest";

type Entry = Interest & {
  owner: string;
  expires: number;
  seen: number;
  submitted?: boolean;
  peer?: string;
  match?: Candidate;
};

// One short-lived, mutually exclusive match per wallet on the Devnet demo server.
export class InterestBook {
  private tickets = new Map<string, Ticket>();
  private entries = new Map<string, Entry>();

  private sweep(now: number) {
    for (const [id, ticket] of this.tickets) if (ticket.expires <= now) this.tickets.delete(id);
    for (const [id, entry] of this.entries) {
      if (entry.expires <= now || now - entry.seen > 30_000) this.leave(id);
    }
  }

  issue(order: Interest, now: number) {
    this.sweep(now);
    if (
      this.tickets.size >= 1000 ||
      !Number.isFinite(order.usd) ||
      order.usd < 1 ||
      order.from === order.to ||
      ![order.from, order.to].every((s) => typeof s === "string" && /^[A-Z0-9]{1,20}$/.test(s))
    )
      return;
    const ticket = { ...order, id: randomUUID(), expires: now + 120_000 };
    this.tickets.set(ticket.id, ticket);
    return ticket;
  }

  lookup(id: string) {
    return this.tickets.get(id);
  }

  join(ticket: Ticket, owner: string, now: number) {
    this.sweep(now);
    if (this.tickets.get(ticket.id) !== ticket || this.entries.size >= 1000) return;
    this.tickets.delete(ticket.id);
    for (const [id, entry] of this.entries) if (entry.owner === owner) this.leave(id);
    const token = randomUUID();
    const expires = now + 300_000;
    this.entries.set(token, { from: ticket.from, to: ticket.to, usd: ticket.usd, expires, owner, seen: now });
    return { token, expires, ...this.poll(token, now) };
  }

  // Keep the other participant's invitation visible until the round closes.
  submitted(token: string, matchId: string, closesAt: number, now: number) {
    this.sweep(now);
    const me = this.entries.get(token);
    if (!me || me.match?.id !== matchId || !me.peer || !Number.isFinite(closesAt)) return false;
    this.entries.delete(token);
    me.expires = Math.min(me.expires, closesAt, now + 45_000);
    me.submitted = true;
    me.seen = me.expires;
    const reserved = randomUUID();
    this.entries.set(reserved, me);
    const other = this.entries.get(me.peer);
    if (other) other.peer = reserved;
    return true;
  }

  leave(token: string) {
    const peer = this.entries.get(token)?.peer;
    const other = peer && this.entries.get(peer);
    if (other) {
      delete other.peer;
      delete other.match;
    }
    this.entries.delete(token);
  }

  poll(token: string, now: number) {
    this.sweep(now);
    const me = this.entries.get(token);
    if (!me) return;
    me.seen = now;
    if (!me.peer) {
      let best = 0;
      let partner: string | undefined;
      for (const [id, other] of this.entries) {
        if (
          other.submitted ||
          other.peer ||
          me.owner === other.owner ||
          me.from !== other.to ||
          me.to !== other.from
        )
          continue;
        const score = Math.min(me.usd, other.usd) / Math.max(me.usd, other.usd);
        if (score > best) {
          best = score;
          partner = id;
        }
      }
      if (partner) {
        const other = this.entries.get(partner)!;
        me.peer = partner;
        other.peer = token;
        me.match = other.match = { id: randomUUID(), usd: Math.min(me.usd, other.usd), since: now };
      }
    }
    return { match: me.match ?? null };
  }
}

const shared = globalThis as typeof globalThis & { samaInterestBook?: InterestBook };
export const book = (shared.samaInterestBook ??= new InterestBook());
