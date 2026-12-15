/**
 * Turns whatever a wallet, the RPC or the SAMA program throws into one plain sentence for the user.
 * Raw Solana messages ("Solana error #-32002; Decode this error by running npx …") never reach the screen.
 */

/** The SAMA program's error table (codes 6000 and up, same order as `SamaError`). */
const SAMA_ERRORS: Record<number, string> = {
  6000: "This round closed before your order landed. Nothing was traded. Please try again.",
  6001: "The reference price is out of date. Please try again in a moment.",
  6002: "The price moved too far from the reference price. Please try again.",
  6003: "Your order details did not match what was sealed. Please try again.",
  6004: "The trade would fill below your minimum. Try again with a smaller amount.",
  6005: "This order is above the per-order limit. Try a smaller amount.",
  6006: "Trading is paused right now. Please try again later.",
  6007: "This swap could not be matched into a valid ring. Please try again.",
  6008: "This order is already filled.",
  6009: "This action is not allowed for your wallet.",
  6010: "The round is not ready for this step. Please try again.",
  6011: "The round is not allowed to close yet. Please try again.",
  6012: "The next round has not opened yet. Please try again in a few seconds.",
  6013: "This token is not enabled for trading yet.",
  6014: "This token has a feature SAMA does not support yet.",
  6015: "Your wallet's approval for this token is missing or too small. Please try again.",
  6016: "Your token account does not match this order. Please refresh and try again.",
  6017: "The order expiry is not valid. Please try again.",
  6018: "Enter an amount above zero.",
  6019: "This order does not belong to the current round. Please try again.",
  6020: "This order cannot be cancelled yet.",
  6021: "The reference prices are not available right now. Please try again.",
  6022: "The ring is missing accounts. Please try again.",
  6023: "The amount is too large to calculate. Try a smaller amount.",
};

export const NO_SOL = "Not enough SOL for network fees. Add a little SOL to your wallet and try again.";
export const NO_BALANCE = "You do not have enough of this token for that amount.";
const BUSY = "The network is busy right now. Please try again in a moment.";
const GENERIC = "This could not be completed. Nothing was traded. Please try again.";

type Loose = {
  message?: unknown;
  context?: { logs?: unknown; err?: unknown; statusCode?: unknown };
  txErr?: unknown;
  cause?: unknown;
};

/** Collects every readable clue (messages, program logs, on-chain error objects) from an error and its causes. */
function clues(e: unknown, out: string[] = [], depth = 0): string[] {
  if (e == null || depth > 4) return out;
  if (typeof e === "string") {
    out.push(e);
    return out;
  }
  const o = e as Loose;
  if (o.message) out.push(String(o.message));
  // The Solana client drops the HTTP status from its production message; keep it so 429/503 read as "busy".
  const status = (o.context as { statusCode?: unknown } | undefined)?.statusCode;
  if (typeof status === "number") out.push(`HTTP ${status}`);
  const logs = o.context?.logs;
  if (Array.isArray(logs)) out.push(logs.join("\n"));
  for (const err of [o.context?.err, o.txErr])
    if (err != null) out.push(JSON.stringify(err, (_, v) => (typeof v === "bigint" ? String(v) : v)));
  if (o.cause) clues(o.cause, out, depth + 1);
  return out;
}

/** The first SAMA error code (6000+) found in the clues, from Anchor logs or a `Custom` instruction error. */
function samaCode(text: string): number | null {
  const m =
    /Error Number: (\d{4})/.exec(text) ??
    /custom program error: 0x([0-9a-f]+)/i.exec(text) ??
    /"Custom":\s*(\d+)/.exec(text);
  if (!m) return null;
  const n = m[0].includes("0x") ? parseInt(m[1]!, 16) : Number(m[1]);
  return n >= 6000 && n in SAMA_ERRORS ? n : null;
}

/** One plain sentence describing what went wrong and what to do next. */
export function describeTxError(e: unknown): string {
  const text = clues(e).join("\n");
  const message = pick(e, text);
  if (message === GENERIC) console.warn("[tx-error] shown as generic; raw cause:", text.slice(0, 1500) || e);
  return message;
}

function pick(e: unknown, text: string): string {
  if (
    /user rejected|rejected the request|request rejected|denied|declined|cancel+ed|user closed|closed the (modal|window)/i.test(
      text,
    )
  )
    return "You cancelled the request in your wallet.";
  const code = samaCode(text);
  if (code != null) return SAMA_ERRORS[code]!;
  if (
    /insufficient lamports|insufficient funds for (fee|rent)|InsufficientFundsForRent|InsufficientFundsForFee|debit an account but found no record|attempt to debit/i.test(
      text,
    )
  )
    return NO_SOL;
  if (
    /custom program error: 0x1\b|"Custom":\s*1\b|insufficient funds|insufficient token|Error: insufficient/i.test(
      text,
    )
  )
    return NO_BALANCE;
  if (/exceeded slippage|ExceededSlippage|slippage tolerance|slippage/i.test(text))
    return "The pool price moved past your minimum. Nothing was traded. Please try again.";
  if (/blockhash not found|blockhash expired|block height exceeded|expired/i.test(text))
    return "The transaction expired before it was confirmed. Nothing was traded. Please try again.";
  if (
    /429|too many requests|rate limit|failed to fetch|fetch failed|network ?error|timed out|timeout|ETIMEDOUT|ECONNRESET|503|502|504|HTTP [45]\d\d/i.test(
      text,
    )
  )
    return BUSY;
  if (/not confirmed in time/i.test(text))
    return "Your transaction is taking longer than usual. Check Activity in a minute before trying again.";
  if (/Solana error #|decode --|@solana\/errors|simulation failed|-32002|preflight/i.test(text))
    return GENERIC;
  // Messages written for the user elsewhere in the app (short and free of hex codes or stack text) are kept as they are.
  const own = typeof (e as Loose | null)?.message === "string" ? ((e as Loose).message as string) : "";
  return own && own.length <= 160 && !/0x[0-9a-f]{2,}|Error:|\bat \w+\.|undefined|\[object/i.test(own)
    ? own
    : GENERIC;
}
