import { address, createSolanaRpc } from "@solana/kit";
import { env } from "@/lib/env";
import { NATIVE_SOL_MINT } from "@/lib/solana";

const TOKEN_PROGRAMS = [
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
] as const;

const rpc = createSolanaRpc(env.rpcUrl);

/** One wallet's token holdings straight from the chain: mint -> UI amount (as the RPC reports it). */
export async function getWalletBalances(owner: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const lamports = await rpc.getBalance(address(owner)).send();
  if (lamports.value > 0n) out[NATIVE_SOL_MINT] = Number(lamports.value) / 1e9;
  for (const programId of TOKEN_PROGRAMS) {
    const res = await rpc
      .getTokenAccountsByOwner(address(owner), { programId: address(programId) }, { encoding: "jsonParsed" })
      .send();
    for (const { account } of res.value) {
      const info = (
        account.data as { parsed?: { info?: { mint: string; tokenAmount: { uiAmountString: string } } } }
      ).parsed?.info;
      if (!info) continue;
      const n = Number(info.tokenAmount.uiAmountString);
      if (Number.isFinite(n) && n > 0) out[info.mint] = (out[info.mint] ?? 0) + n;
    }
  }
  return out;
}
