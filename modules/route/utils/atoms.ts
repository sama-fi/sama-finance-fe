/** Whole-number atoms for a UI amount, without float drift. Rounds down so the swap never asks for more than the wallet holds. */
export function toAtoms(units: number, decimals: number): string {
  if (!Number.isFinite(units) || units <= 0) return "0";
  const [whole, frac = ""] = units.toFixed(decimals + 2).split(".");
  const atoms = BigInt(whole + frac.slice(0, decimals).padEnd(decimals, "0"));
  return atoms.toString();
}

/** An external swap must protect at least the signed rate on the remaining input. */
export function coversRemainder(sell: string, minimum: string, left: string, output: string) {
  if (![sell, minimum, left, output].every((v) => /^\d{1,20}$/.test(v) && BigInt(v) > 0n)) return false;
  return BigInt(left) <= BigInt(sell) && BigInt(output) * BigInt(sell) >= BigInt(left) * BigInt(minimum);
}
