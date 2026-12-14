/** Whole-number atoms for a UI amount, without float drift. Rounds down so the swap never asks for more than the wallet holds. */
export function toAtoms(units: number, decimals: number): string {
  if (!Number.isFinite(units) || units <= 0) return "0";
  const [whole, frac = ""] = units.toFixed(decimals + 2).split(".");
  const atoms = BigInt(whole + frac.slice(0, decimals).padEnd(decimals, "0"));
  return atoms.toString();
}
