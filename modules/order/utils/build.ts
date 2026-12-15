import {
  AccountRole,
  address,
  appendTransactionMessageInstructions,
  compileTransaction,
  createSolanaRpc,
  createTransactionMessage,
  getAddressEncoder,
  getProgramDerivedAddress,
  getTransactionEncoder,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Instruction,
} from "@solana/kit";
import { env } from "@/lib/env";

const TOKEN = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const TOKEN_2022 = address("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
const ATA_PROGRAM = address("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const SYSTEM = address("11111111111111111111111111111111");
const PLACE_ORDER = Uint8Array.from([51, 194, 155, 175, 109, 130, 96, 106]);

export const rpc = createSolanaRpc(env.rpcUrl);
const enc = getAddressEncoder();
const te = new TextEncoder();
const u64 = (n: bigint) => {
  if (n < 0n || n > 0xffffffffffffffffn) throw new Error("Amount is outside the supported token range.");
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, n, true);
  return b;
};
const i64 = (n: bigint) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigInt64(0, n, true);
  return b;
};
const cat = (...p: Uint8Array[]) => {
  const o = new Uint8Array(p.reduce((s, x) => s + x.length, 0));
  let i = 0;
  for (const x of p) {
    o.set(x, i);
    i += x.length;
  }
  return o;
};
const bytes = (a: Address) => enc.encode(a) as Uint8Array;
const tokenProgramOf = (p: "token" | "token-2022") => (p === "token" ? TOKEN : TOKEN_2022);

export type OrderAsset = { mint: string; decimals: number; tokenProgram: "token" | "token-2022" };

export const findAta = async (owner: string, a: OrderAsset): Promise<Address> =>
  (
    await getProgramDerivedAddress({
      programAddress: ATA_PROGRAM,
      seeds: [bytes(address(owner)), bytes(tokenProgramOf(a.tokenProgram)), bytes(address(a.mint))],
    })
  )[0];

/** Decimal string of a token amount to raw atoms, with no float rounding surprises. Rounds down. */
export function toAtoms(amount: number, decimals: number): bigint {
  const [i, f = ""] = amount.toFixed(decimals + 2).split(".");
  return BigInt(i! + (f + "0".repeat(decimals)).slice(0, decimals));
}

async function sha256(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", data as BufferSource));
}
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));

export type BuiltOrder = {
  batch: Address;
  tx: Uint8Array;
  order: Address;
  nonce: bigint;
  sellAtoms: bigint;
  minReceiveAtoms: bigint;
  salt: string;
};

/**
 * One transaction, one wallet signature: make sure the wallet has an account for what it buys, approve the SAMA
 * authority for exactly the amount sold, and seal the order (`approve_checked` + `place_order`). Nothing leaves the
 * wallet until the round settles.
 */
export async function buildOrderTx(input: {
  programId: string;
  owner: string;
  sell: OrderAsset;
  buy: OrderAsset;
  sellAmount: number;
  /** Exact atoms to sell; when set it wins over `sellAmount` so rounding can never exceed the balance. */ sellAtoms?: bigint;
  minReceive: number;
  batchNo: number;
  expiresAtSec: number;
}): Promise<BuiltOrder> {
  const programId = address(input.programId);
  const owner = address(input.owner);
  const pda = async (seeds: Uint8Array[]) =>
    (await getProgramDerivedAddress({ programAddress: programId, seeds }))[0];
  const config = await pda([te.encode("config")]);
  const auth = await pda([te.encode("auth")]);
  const batch = await pda([te.encode("batch"), u64(BigInt(input.batchNo))]);
  const nonce = BigInt(Date.now()) * 1000n + BigInt(Math.floor(Math.random() * 1000));
  const order = await pda([te.encode("order"), bytes(owner), u64(nonce)]);
  const userState = await pda([te.encode("user"), bytes(owner)]);
  const sellAsset = await pda([te.encode("asset"), bytes(address(input.sell.mint))]);
  const sellAta = await findAta(input.owner, input.sell);
  const buyAta = await findAta(input.owner, input.buy);

  const sellAtoms = input.sellAtoms ?? toAtoms(input.sellAmount, input.sell.decimals);
  const minReceiveAtoms = toAtoms(input.minReceive, input.buy.decimals);
  const saltBytes = crypto.getRandomValues(new Uint8Array(32));
  const commitment = await sha256(
    cat(bytes(owner), u64(nonce), bytes(address(input.buy.mint)), u64(minReceiveAtoms), saltBytes),
  );
  const sellProgram = tokenProgramOf(input.sell.tokenProgram);

  const createBuyAta: Instruction = {
    programAddress: ATA_PROGRAM,
    accounts: [
      { address: owner, role: AccountRole.WRITABLE_SIGNER },
      { address: buyAta, role: AccountRole.WRITABLE },
      { address: owner, role: AccountRole.READONLY },
      { address: address(input.buy.mint), role: AccountRole.READONLY },
      { address: SYSTEM, role: AccountRole.READONLY },
      { address: tokenProgramOf(input.buy.tokenProgram), role: AccountRole.READONLY },
    ],
    data: Uint8Array.of(1),
  };
  const approve: Instruction = {
    programAddress: sellProgram,
    accounts: [
      { address: sellAta, role: AccountRole.WRITABLE },
      { address: address(input.sell.mint), role: AccountRole.READONLY },
      { address: auth, role: AccountRole.READONLY },
      { address: owner, role: AccountRole.READONLY_SIGNER },
    ],
    data: cat(Uint8Array.of(13), u64(sellAtoms), Uint8Array.of(input.sell.decimals)),
  };
  const place: Instruction = {
    programAddress: programId,
    accounts: [
      { address: owner, role: AccountRole.WRITABLE_SIGNER },
      { address: config, role: AccountRole.READONLY },
      { address: batch, role: AccountRole.WRITABLE },
      { address: order, role: AccountRole.WRITABLE },
      { address: userState, role: AccountRole.WRITABLE },
      { address: address(input.sell.mint), role: AccountRole.READONLY },
      { address: sellAsset, role: AccountRole.READONLY },
      { address: sellAta, role: AccountRole.READONLY },
      { address: auth, role: AccountRole.READONLY },
      { address: SYSTEM, role: AccountRole.READONLY },
    ],
    data: cat(
      PLACE_ORDER,
      u64(BigInt(input.batchNo)),
      u64(nonce),
      u64(sellAtoms),
      commitment,
      i64(BigInt(input.expiresAtSec)),
    ),
  };

  const { value: bh } = await rpc.getLatestBlockhash().send();
  const msg = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(owner, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(bh, m),
    (m) => appendTransactionMessageInstructions([createBuyAta, approve, place], m),
  );
  const tx = getTransactionEncoder().encode(compileTransaction(msg)) as Uint8Array;
  return { tx, batch, order, nonce, sellAtoms, minReceiveAtoms, salt: b64(saltBytes) };
}

/** Polls until the signature is confirmed (or fails), so the order is on chain before the bot looks for it. */
export async function confirm(signature: string, timeoutMs = 45_000): Promise<void> {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const st = (await rpc.getSignatureStatuses([signature as never]).send()).value[0];
    if (st?.err) throw Object.assign(new Error("The transaction failed on Solana."), { txErr: st.err });
    if (st && (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) return;
    await new Promise((r) => setTimeout(r, 1200));
  }
  throw new Error("The transaction was not confirmed in time.");
}
