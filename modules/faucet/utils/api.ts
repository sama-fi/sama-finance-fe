import { env } from "@/lib/env";

export type FaucetResult = {
  address: string;
  minted: { symbol: string; label: string; amount: number }[];
  signatures: string[];
  next_claim_in_s?: number;
};

export type FaucetInfo = {
  defaults: string[];
  /** Whole tokens one claim gives, per upper-case symbol. A stock with no price right now is absent and cannot be claimed. */
  amounts: Record<string, number>;
  /** Dollar value of one stock claim. */
  stockUsd: number;
  /** True when the server demands a Cloudflare Turnstile token with every claim. */
  humanCheck: boolean;
  limits: { walletCooldownS: number; perIpPerDay: number; globalPerDay: number };
  /** Seconds each token is still locked for this wallet, keyed by upper-case symbol. A token that is free is absent. */
  cooldowns: Record<string, number>;
  remainingToday: number;
  /** What this wallet received from the faucet, newest first. */
  history: { symbol: string; label: string; amount: number; sig: string; ts: number }[];
};

/** Thrown with the server's message; `retryInS` is set when the wallet has to wait. */
export class FaucetError extends Error {
  constructor(
    message: string,
    readonly retryInS?: number,
  ) {
    super(message);
  }
}

const url = () => `${env.apiUrl.replace(/\/$/, "")}/v1/faucet`;

/** The devnet faucet answers with a plain JSON body, not the `{data, meta}` envelope the rest of the API uses. */
export async function getFaucetInfo(address: string, signal?: AbortSignal): Promise<FaucetInfo> {
  const res = await fetch(`${url()}?address=${encodeURIComponent(address)}`, { signal, cache: "no-store" });
  if (!res.ok) throw new FaucetError(`Faucet is unavailable (${res.status}).`);
  // A server that has not been updated yet sends only some of these fields, so every one gets a safe default.
  const raw = (await res.json()) as Partial<FaucetInfo>;
  return {
    defaults: raw.defaults ?? [],
    amounts: raw.amounts ?? {},
    stockUsd: raw.stockUsd ?? 10,
    humanCheck: raw.humanCheck ?? false,
    limits: {
      walletCooldownS: raw.limits?.walletCooldownS ?? 86_400,
      perIpPerDay: raw.limits?.perIpPerDay ?? 10,
      globalPerDay: raw.limits?.globalPerDay ?? 300,
    },
    cooldowns: raw.cooldowns ?? {},
    remainingToday: raw.remainingToday ?? raw.limits?.globalPerDay ?? 300,
    history: raw.history ?? [],
  };
}

export async function claimFaucet(
  address: string,
  symbols: string[] | undefined,
  token: string | undefined,
): Promise<FaucetResult> {
  const res = await fetch(url(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ address, symbols, token }),
  });
  const body = (await res.json().catch(() => ({}))) as FaucetResult & { error?: string; retry_in_s?: number };
  if (!res.ok) throw new FaucetError(body.error ?? `Faucet failed (${res.status})`, body.retry_in_s);
  return body;
}
