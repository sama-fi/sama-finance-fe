import { env } from "@/lib/env";

/** Privy and wallet-standard name chains in CAIP-2 style. */
export const SOLANA_CHAIN = env.cluster === "devnet" ? "solana:devnet" : "solana:mainnet";

const explorerCluster = env.cluster === "devnet" ? "?cluster=devnet" : "";
export const txUrl = (signature: string): string =>
  `https://explorer.solana.com/tx/${signature}${explorerCluster}`;
export const addressUrl = (address: string): string =>
  `https://explorer.solana.com/address/${address}${explorerCluster}`;

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
/** Encodes bytes (a transaction signature) as base58, the form explorers expect. */
export function toBase58(bytes: Uint8Array): string {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  let out = "";
  while (n > 0n) {
    out = BASE58[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (const b of bytes) {
    if (b !== 0) break;
    out = `1${out}`;
  }
  return out;
}

/** Marker mint for native SOL in balances and the asset list (the wrapped-SOL mint address). */
export const NATIVE_SOL_MINT = "So11111111111111111111111111111111111111112";
