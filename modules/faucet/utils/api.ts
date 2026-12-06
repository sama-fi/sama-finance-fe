import { env } from "@/lib/env";

export type FaucetResult = { address: string; minted: { symbol: string; label: string; amount: number }[]; signatures: string[] };

/** The devnet faucet answers with a plain JSON body, not the `{data, meta}` envelope the rest of the API uses. */
export async function claimFaucet(address: string, symbols?: string[]): Promise<FaucetResult> {
  const res = await fetch(`${env.apiUrl.replace(/\/$/, "")}/v1/faucet`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address, symbols }) });
  const body = (await res.json().catch(() => ({}))) as FaucetResult & { error?: string };
  if (!res.ok) throw new Error(body.error ?? `Faucet failed (${res.status})`);
  return body;
}
