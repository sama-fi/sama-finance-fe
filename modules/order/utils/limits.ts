import { address, createSolanaRpc, getProgramDerivedAddress } from "@solana/kit";
import { env } from "@/lib/env";

/** Conservative per-order ceiling based on the program's settlement limit per leg. */
export async function orderLimitUsd(programId: string): Promise<number> {
  try {
    const [cfg] = await getProgramDerivedAddress({
      programAddress: address(programId),
      seeds: [new TextEncoder().encode("config")],
    });
    const acc = await createSolanaRpc(env.rpcUrl).getAccountInfo(cfg, { encoding: "base64" }).send();
    const data = acc.value?.data;
    if (!data || acc.value?.owner !== programId) throw new Error("Missing program configuration");
    const raw = Uint8Array.from(atob(data[0]), (c) => c.charCodeAt(0));
    // Anchor layout: 8 discriminator + 3 keys + paused + 5 x i64/u64 + 2 x u16 guards, then max_order_usd_e8 (u64).
    const usd = Number(new DataView(raw.buffer).getBigUint64(8 + 96 + 1 + 40 + 4, true)) / 1e8;
    if (!(usd > 0) || raw[104] !== 0) throw new Error("Trading unavailable");
    return usd;
  } catch {
    throw new Error("Cannot confirm the current trading limit or pause status. Retry before signing.");
  }
}
