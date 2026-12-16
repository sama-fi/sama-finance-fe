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
import { NATIVE_SOL_MINT } from "@/lib/solana";

const TOKEN = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const TOKEN_2022 = address("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
const ATA_PROGRAM = address("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const SYSTEM = address("11111111111111111111111111111111");
const u64 = (n: bigint) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, n, true);
  return b;
};

export type TransferAsset = OrderAsset & { symbol: string };

/** Leaves room for the fee (and the rent of a new account) when the whole SOL balance is sent. */
export const SOL_RESERVE = 0.01;

/** One transaction for one signature: SOL goes by a system transfer; a token creates the recipient's account if it is missing, then `transfer_checked`. */
export async function buildTransferTx(input: {
  owner: string;
  to: string;
  asset: TransferAsset;
  amount: number;
}): Promise<Uint8Array> {
  const owner = address(input.owner),
    to = address(input.to);
  const atoms = toAtoms(input.amount, input.asset.decimals);
  if (atoms <= 0n) throw new Error("Enter an amount.");
  const ixs: Instruction[] = [];
  if (input.asset.mint === NATIVE_SOL_MINT) {
    const data = new Uint8Array(12);
    new DataView(data.buffer).setUint32(0, 2, true);
    data.set(u64(atoms), 4);
    ixs.push({
      programAddress: SYSTEM,
      accounts: [
        { address: owner, role: AccountRole.WRITABLE_SIGNER },
        { address: to, role: AccountRole.WRITABLE },
      ],
      data,
    });
  } else {
    const program = input.asset.tokenProgram === "token" ? TOKEN : TOKEN_2022;
    const [src, dst] = await Promise.all([findAta(input.owner, input.asset), findAta(input.to, input.asset)]);
    ixs.push({
      programAddress: ATA_PROGRAM,
      accounts: [
        { address: owner, role: AccountRole.WRITABLE_SIGNER },
        { address: dst, role: AccountRole.WRITABLE },
        { address: to, role: AccountRole.READONLY },
        { address: address(input.asset.mint), role: AccountRole.READONLY },
        { address: SYSTEM, role: AccountRole.READONLY },
        { address: program, role: AccountRole.READONLY },
      ],
      data: Uint8Array.of(1),
    });
    const data = new Uint8Array(10);
    data[0] = 12;
    data.set(u64(atoms), 1);
    data[9] = input.asset.decimals;
    ixs.push({
      programAddress: program,
      accounts: [
        { address: src, role: AccountRole.WRITABLE },
        { address: address(input.asset.mint), role: AccountRole.READONLY },
        { address: dst, role: AccountRole.WRITABLE },
        { address: owner, role: AccountRole.READONLY_SIGNER },
      ],
      data,
    });
  }
  const { value: bh } = await rpc.getLatestBlockhash().send();
  const msg = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(owner, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(bh, m),
    (m) => appendTransactionMessageInstructions(ixs, m),
  );
  return getTransactionEncoder().encode(compileTransaction(msg)) as Uint8Array;
}
