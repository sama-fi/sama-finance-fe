import { Card } from "@/components/ui/card";
import { env } from "@/lib/env";
import { money, tokenAmountPrecise } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { breakdown } from "../utils/execution";
import type { Result } from "../types/match";

export function ExecutionBreakdown({ result }: { result: Result }) {
  const b = breakdown(result.executions);
  const rows = [
    ["Matched in SAMA", "bg-match"],
    ["Liquidity providers", "bg-act"],
    ["External routing", "bg-t2"],
    ["Remaining unmatched", "bg-t3"],
    ["Awaiting confirmation", "bg-warn"],
  ] as const;
  return (
    <Card className="mt-5 w-full text-left">
      <h2 className="text-lg font-semibold">Execution breakdown</h2>
      <p className="mt-1 text-xs text-t2">
        {result.kind === "swap"
          ? `Of ${tokenAmountPrecise(b.total, result.from)} ${tokenLabel(result.from)} submitted`
          : `Of ${money(b.total)} submitted · weighted by original order value`}
      </p>
      <div className="mt-4 grid gap-3.5" aria-live="polite">
        {rows.map(([label, color], i) => {
          if (i === 4 && !b.pending) return null;
          const value = b.percentages[i]!;
          return (
            <div key={label}>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[13px]">
                <span>{label}</span>
                <b className="tabular-nums">{value}%</b>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-bd" aria-hidden="true">
                <div
                  className={`h-full rounded-full ${color} motion-safe:transition-[width]`}
                  style={{ width: value + "%" }}
                />
              </div>
            </div>
          );
        })}
      </div>
      {(env.cluster === "devnet" || b.test > 0) && b.total > 0 && (
        <p className="mt-4 text-xs text-t3">
          Of submitted value, {((100 * b.peers) / b.total).toFixed(1)}% came from other SAMA wallets and{" "}
          {((100 * b.test) / b.total).toFixed(1)}% from identified test bots. Both are included in Matched in
          SAMA.
        </p>
      )}
    </Card>
  );
}
