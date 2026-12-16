import type { PlacedOrder } from "../../order/utils/place";

export type Execution = {
  owner: string;
  sell_mint: string;
  buy_mint: string | null;
  sell_atoms: string;
  sama_atoms: string;
  provider_atoms: string;
  received_atoms: string;
  remaining_atoms: string;
  status: "filled" | "partial" | "unmatched" | "open";
  final: boolean;
  fills: {
    saved_usd?: number | null;
    sig: string;
    ring: number;
    give: string;
    receive: string;
    source: "sama" | "provider";
    supplier: string;
    bot: boolean;
  }[];
};
export type RouteReceipt = {
  signature: string;
  status: "pending" | "confirmed" | "failed";
  received?: string;
};
export type OrderExecution = {
  placed: PlacedOrder;
  execution: Execution;
  route?: RouteReceipt;
};
const unsigned = (s: string) => typeof s === "string" && /^\d{1,20}$/.test(s);

// Only accept a complete, non-overlapping ledger for the exact signed order.
export function validExecution(p: PlacedOrder, e: Execution | undefined): e is Execution {
  if (
    !e ||
    typeof e.final !== "boolean" ||
    e.owner !== p.owner ||
    e.sell_mint !== p.sellMint ||
    e.sell_atoms !== p.sellAtoms ||
    !Array.isArray(e.fills) ||
    ![e.sell_atoms, e.sama_atoms, e.provider_atoms, e.remaining_atoms, e.received_atoms].every(unsigned)
  )
    return false;
  let sama = 0n,
    provider = 0n,
    received = 0n;
  const seen = new Set<number>();
  for (const f of e.fills) {
    if (
      !f ||
      !f.sig ||
      !f.supplier ||
      typeof f.bot !== "boolean" ||
      !Number.isSafeInteger(f.ring) ||
      f.ring < 0 ||
      seen.has(f.ring) ||
      !unsigned(f.give) ||
      !unsigned(f.receive) ||
      BigInt(f.give) <= 0n ||
      BigInt(f.receive) <= 0n ||
      BigInt(f.receive) * BigInt(p.sellAtoms) < BigInt(f.give) * BigInt(p.minAtoms) ||
      e.buy_mint !== p.buyMint
    )
      return false;
    seen.add(f.ring);
    if (f.source === "provider" && !f.bot) provider += BigInt(f.give);
    else if (f.source === "sama") sama += BigInt(f.give);
    else return false;
    received += BigInt(f.receive);
  }
  const left = BigInt(e.remaining_atoms);
  return (
    BigInt(p.sellAtoms) > 0n &&
    sama === BigInt(e.sama_atoms) &&
    provider === BigInt(e.provider_atoms) &&
    received === BigInt(e.received_atoms) &&
    sama + provider + left === BigInt(p.sellAtoms) &&
    e.status === (!left ? "filled" : e.fills.length ? "partial" : e.final ? "unmatched" : "open")
  );
}

export function outcomeOf(orders: OrderExecution[], expected: number) {
  if (!orders.length || orders.some((x) => !x.execution.final)) return null;
  if (orders.every((x) => x.execution.status === "unmatched")) return "none";
  return orders.length === expected && orders.every((x) => x.execution.status === "filled")
    ? "full"
    : "partial";
}

// Weight each submitted order by its original input value. Unsubmitted orders have no execution.
export function breakdown(orders: OrderExecution[]) {
  let test = 0;
  let sama = 0,
    provider = 0,
    external = 0,
    pending = 0,
    remaining = 0,
    total = 0;
  for (const { placed, execution: e, route } of orders) {
    const weight = placed.usd ?? placed.amount;
    const scale = weight / Number(e.sell_atoms);
    total += weight;
    sama += Number(e.sama_atoms) * scale;
    for (const f of e.fills) if (f.bot) test += Number(f.give) * scale;
    provider += Number(e.provider_atoms) * scale;
    const left = Number(e.remaining_atoms) * scale;
    if (route?.status === "confirmed") external += left;
    else if (route?.status === "pending") pending += left;
    else remaining += left;
  }
  const values = [sama, provider, external, remaining, pending].map((x) => (total ? (x * 1000) / total : 0));
  const tenths = values.map(Math.floor);
  const byFraction = values
    .map((v, i) => ({ i, fraction: v - tenths[i]! }))
    .sort((a, b) => b.fraction - a.fraction);
  const missing = total ? 1000 - tenths.reduce((s, x) => s + x, 0) : 0;
  for (const { i } of byFraction.slice(0, missing)) tenths[i]!++;
  return {
    total,
    sama,
    test,
    peers: Math.max(0, sama - test),
    provider,
    external,
    remaining,
    pending,
    percentages: tenths.map((n) => n / 10),
  };
}

type Balance = { owner?: string; mint: string; uiTokenAmount: { amount: string } };
export function routeReceived(
  p: PlacedOrder,
  left: string,
  before: readonly Balance[],
  after: readonly Balance[],
) {
  const sum = (rows: readonly Balance[], mint: string) =>
    rows.reduce(
      (n, b) => (b.owner === p.owner && b.mint === mint ? n + BigInt(b.uiTokenAmount.amount) : n),
      0n,
    );
  const sold = sum(before, p.sellMint) - sum(after, p.sellMint);
  const received = sum(after, p.buyMint) - sum(before, p.buyMint);
  return sold === BigInt(left) && received > 0n ? String(received) : null;
}
