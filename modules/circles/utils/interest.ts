import type { IdxActivity } from "@/modules/indexer/types/indexer";

export type Interest = { from: string; to: string; usd: number };
export type Ticket = Interest & { id: string; expires: number };
export type Candidate = { id: string; usd: number; since: number };

export function matchesPlan(ticket: Interest, orders: Interest[]) {
  return orders.some(
    (order) =>
      order.from === ticket.from &&
      order.to === ticket.to &&
      Math.abs(order.usd - ticket.usd) <= Math.max(0.01, ticket.usd * 0.02),
  );
}

export function invitation(ticket: Ticket) {
  return [
    "SAMA Devnet • Find a Circle partner for five minutes",
    `Offer up to USD ${ticket.usd.toFixed(2)} of ${ticket.from} for ${ticket.to}.`,
    "This message does not authorize a transaction.",
    `Request ${ticket.id} valid until ${new Date(ticket.expires).toISOString()}`,
  ].join("\n");
}

// Require a complete, reconciled position. Transfers and faucet balances lack a purchase price.
export function gainPct(history: IdxActivity[], symbol: string, balance: number, price: number) {
  if (symbol === "USDC" || history.length >= 100 || !(balance > 0 && price > 0)) return null;
  let units = 0;
  let cost = 0;
  for (const fill of [...history].reverse().sort((a, b) => a.ts - b.ts)) {
    if (fill.buy_symbol === symbol) {
      if (!(fill.receive_ui > 0 && fill.usd > 0)) return null;
      units += fill.receive_ui;
      cost += fill.usd;
    } else if (fill.sell_symbol === symbol) {
      if (!(fill.give_ui > 0) || fill.give_ui > units + 1e-9 || units <= 0) return null;
      cost *= Math.max(0, 1 - fill.give_ui / units);
      units = Math.max(0, units - fill.give_ui);
    }
  }
  if (!cost || Math.abs(units - balance) > 1e-8) return null;
  const gain = ((balance * price) / cost - 1) * 100;
  return Number.isFinite(gain) ? Math.round(gain * 100) / 100 : null;
}
