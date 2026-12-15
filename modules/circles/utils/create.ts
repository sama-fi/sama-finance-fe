import {
  AccountRole,
  address,
  appendTransactionMessageInstructions,
  compileTransaction,
  createTransactionMessage,
  getTransactionEncoder,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Instruction,
} from "@solana/kit";
import { findAta, rpc, toAtoms, type OrderAsset } from "@/modules/order/utils/build";

const TOKEN = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const TOKEN_2022 = address("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
const ATA_PROGRAM = address("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const SYSTEM = address("11111111111111111111111111111111");
const MEMO = address("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
const u64 = (n: bigint) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, n, true);
  return b;
};

/** The text the payment carries, so one fee pays for exactly one Circle. The indexer looks for the same string. */
export const circleMemo = (id: string) => `sama:circle:${id}`;

/** Circle id from two symbols, the way the indexer names it: lower case, sorted, joined by a dash. */
export const circleIdOf = (a: string, b: string) => [a.toLowerCase(), b.toLowerCase()].sort().join("-");

/**
 * One transaction, one signature: make sure the treasury has an account for the fee token, send the fee with `transfer_checked`,
 * and attach the memo that names the Circle.
 */
export async function buildCircleFeeTx(input: {
  owner: string;
  treasury: string;
  fee: OrderAsset;
  feeAmount: number;
  circleId: string;
}): Promise<Uint8Array> {
  const owner = address(input.owner),
    treasury = address(input.treasury);
  const atoms = toAtoms(input.feeAmount, input.fee.decimals);
  if (atoms <= 0n) throw new Error("The fee is not set.");
  const program = input.fee.tokenProgram === "token" ? TOKEN : TOKEN_2022;
  const mint = address(input.fee.mint);
  const [src, dst] = await Promise.all([findAta(input.owner, input.fee), findAta(input.treasury, input.fee)]);
  const data = new Uint8Array(10);
  data[0] = 12;
  data.set(u64(atoms), 1);
  data[9] = input.fee.decimals;
  const ixs: Instruction[] = [
    {
      programAddress: ATA_PROGRAM,
      accounts: [
        { address: owner, role: AccountRole.WRITABLE_SIGNER },
        { address: dst, role: AccountRole.WRITABLE },
        { address: treasury, role: AccountRole.READONLY },
        { address: mint, role: AccountRole.READONLY },
        { address: SYSTEM, role: AccountRole.READONLY },
        { address: program, role: AccountRole.READONLY },
      ],
      data: Uint8Array.of(1), // create if missing
    },
    {
      programAddress: program,
      accounts: [
        { address: src, role: AccountRole.WRITABLE },
        { address: mint, role: AccountRole.READONLY },
        { address: dst, role: AccountRole.WRITABLE },
        { address: owner, role: AccountRole.READONLY_SIGNER },
      ],
      data,
    },
    {
      programAddress: MEMO,
      accounts: [{ address: owner, role: AccountRole.READONLY_SIGNER }],
      data: new TextEncoder().encode(circleMemo(input.circleId)),
    },
  ];
  const { value: bh } = await rpc.getLatestBlockhash().send();
  const msg = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(owner, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(bh, m),
    (m) => appendTransactionMessageInstructions(ixs, m),
  );
  return getTransactionEncoder().encode(compileTransaction(msg)) as Uint8Array;
}
