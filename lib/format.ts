/** Number and label formatting shared by every screen. Amounts are USD; token amounts follow the demo's rules. */

const nfCache = new Map<string, Intl.NumberFormat>();
function formatter(min: number, max: number): Intl.NumberFormat {
  const key = `${min}:${max}`;
  let f = nfCache.get(key);
  if (!f)
    nfCache.set(
      key,
      (f = new Intl.NumberFormat("en-US", { minimumFractionDigits: min, maximumFractionDigits: max })),
    );
  return f;
}

export const nf = (n: number, digits = 2): string => formatter(digits, digits).format(n);

/** USD, e.g. "$1,234.50". Pass `digits` to override the default of 2. */
export const money = (usd: number, digits = 2): string => `$${nf(usd, digits)}`;
export const price = (usd: number): string => money(usd, usd < 10 ? 3 : 2);

/** Token amount in a balance row. */
export const tokenAmount = (n: number): string => nf(n, 2);
/** Token amount with more precision for small numbers (receive side, minimums). */
export const tokenAmountPrecise = (n: number, symbol: string): string =>
  symbol === "USDC" ? nf(n, 2) : nf(n, n < 10 ? 4 : 2);

/** Significant-digit string for an editable amount field; empty for zero, NaN or negatives. */
export function editableAmount(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "";
  const digits = n >= 1000 ? 2 : n >= 1 ? Math.max(2, 4 - Math.floor(Math.log10(n))) : 6;
  return String(+n.toFixed(digits));
}

/** The whole balance as an editable string, never rounded up (rounding up would put Max above what the wallet holds). */
export function maxAmount(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "";
  return n.toFixed(12).replace(/\.?0+$/, "");
}

/** Rate or amount with just enough digits to be useful: 2 for large numbers, up to 6 for small ones. "–" when unusable. */
export function compactAmount(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "–";
  const digits = n >= 1000 ? 2 : n >= 1 ? Math.max(2, 4 - Math.floor(Math.log10(n)) - 1) : 4;
  return Number(n.toFixed(6)).toLocaleString("en-US", {
    maximumFractionDigits: Math.min(6, Math.max(2, digits)),
  });
}

/** "$48.2M", "$3.6K", "$900": large dollar figures for tables and tiles. */
export function compactMoney(usd: number): string {
  const abs = Math.abs(usd);
  if (abs >= 1e9) return `$${+(usd / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `$${+(usd / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `$${+(usd / 1e3).toFixed(1)}K`;
  return `$${Math.round(usd)}`;
}

export const pct = (n: number, digits = 2): string =>
  `${n > 0 ? "+" : n < 0 ? "-" : ""}${Math.abs(n).toFixed(digits)}%`;
export const signClass = (n: number): "pos" | "neg" | "mut" => (n > 0 ? "pos" : n < 0 ? "neg" : "mut");

/** "7xKp…3fQe" */
export const shortAddress = (a: string, head = 4, tail = 4): string =>
  a.length > head + tail + 1 ? `${a.slice(0, head)}…${a.slice(-tail)}` : a;

export const clockTime = (ts: number): string =>
  new Date(ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export const waitText = (seconds: number): string =>
  seconds ? `${Math.floor(seconds / 60)} min ${seconds % 60} s` : "–";
