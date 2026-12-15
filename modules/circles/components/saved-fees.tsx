import { money } from "@/lib/format";
import type { Circle } from "../types/circles";

export function SavingAmount({ value }: { value: number }) {
  const abs = Math.abs(value);
  return (
    <span className={value < 0 ? "text-neg" : value > 0 ? "text-pos" : "text-t2"}>
      {value < 0 ? "−" : ""}
      {abs > 0 && abs < 0.01 ? "<$0.01" : money(abs)}
    </span>
  );
}

export function SavedFees({ circle }: { circle: Circle }) {
  if (circle.savedUsd != null)
    return (
      <>
        <SavingAmount value={circle.savedUsd} />
        <span className="block text-xs font-normal text-t2">
          {circle.compared}/{circle.swaps} fills
        </span>
      </>
    );
  if (circle.estimatedFees == null) return <span className="text-t3">N/A</span>;
  return (
    <span className="text-t2">
      Est. <SavingAmount value={circle.estimatedFees} />
    </span>
  );
}

export function SavingsNote() {
  return (
    <p className="my-3 text-xs text-t2">
      Saved compares confirmed output with a Devnet Meteora quote for the same input before settlement. Only
      compared fills count. Negative values favor the pool. Est. means estimated pool fees on 24h volume
      without a recorded comparison. Network fees are excluded.
    </p>
  );
}
