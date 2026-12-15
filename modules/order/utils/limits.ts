import { address, createSolanaRpc, getProgramDerivedAddress } from "@solana/kit";
import { env } from "@/lib/env";

/** No cap when the config cannot be read: the program itself is the only judge of an order's size. */
export const ORDER_LIMIT_USD = Number.POSITIVE_INFINITY;

let cached: { at: number; usd: number } | null = null;

/**
 * The largest order value (USD) the program will settle, read from its config account. A bigger order is accepted on
 * chain but every ring it joins is rejected (`OrderTooLarge`), so it can never match.
 */
export async function orderLimitUsd(programId: string): Promise<number> {
  if (cached && Date.now() - cached.at < 5 * 60_000) return cached.usd;
  try {
    const [cfg] = await getProgramDerivedAddress({
      programAddress: address(programId),
      seeds: [new TextEncoder().encode("config")],
    });
    const acc = await createSolanaRpc(env.rpcUrl).getAccountInfo(cfg, { encoding: "base64" }).send();
    const data = acc.value?.data;
    if (!data) return ORDER_LIMIT_USD;
    const raw = Uint8Array.from(atob(data[0]), (c) => c.charCodeAt(0));
    // Anchor layout: 8 discriminator + 3 keys + paused + 5 x i64/u64 + 2 x u16 guards, then max_order_usd_e8 (u64).
    const usd = Number(new DataView(raw.buffer).getBigUint64(8 + 96 + 1 + 40 + 4, true)) / 1e8;
    cached = { at: Date.now(), usd: usd > 0 ? usd : ORDER_LIMIT_USD };
    return cached.usd;
  } catch {
    return ORDER_LIMIT_USD;
  }
}
