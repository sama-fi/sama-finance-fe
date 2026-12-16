import { env } from "@/lib/env";

const base = () => `${env.apiUrl.replace(/\/$/, "")}/v1/bot`;

export type RoundWindow = {
  batch_no: number | null;
  open: boolean;
  closes_in_s: number;
  phase: string;
  paused: boolean;
  tradable: string[];
  upcoming?: Array<{ a: string; b: string }>;
};

export async function getWindow(signal?: AbortSignal): Promise<RoundWindow> {
  const res = await fetch(`${base()}/window`, { signal, cache: "no-store" });
  if (!res.ok) throw new Error("Cannot reach SAMA right now.");
  return ((await res.json()) as { data: RoundWindow }).data;
}

export type UserOrderBody = {
  owner: string;
  order: string;
  nonce: string;
  sell_mint: string;
  buy_mint: string;
  sell_amount: string;
  min_receive: string;
  salt: string;
};
export type UserOrderReply = { ok: boolean; round: number; counter_receive?: string; closes_at: number };

/** Tells the SAMA matcher what the wallet sealed, so the ring can settle (PRD 7.1). The program checks it against the commitment. */
export async function postUserOrder(body: UserOrderBody): Promise<UserOrderReply> {
  const res = await fetch(`${base()}/user-order`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  const j = (await res.json().catch(() => ({}))) as { data?: UserOrderReply; error?: string };
  if (
    !res.ok ||
    !j.data ||
    j.data.ok === false ||
    !Number.isFinite(j.data.round) ||
    !Number.isFinite(j.data.closes_at)
  ) {
    throw new Error(j.error ?? `The matcher refused the order (${res.status}).`);
  }
  return j.data;
}
