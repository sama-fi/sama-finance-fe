"use client";

import { useMemo, useState } from "react";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { useToast } from "@/components/shell/toast-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented } from "@/components/ui/segmented";
import { env } from "@/lib/env";
import { buildPlan, driftRows, TARGET_PRESETS } from "@/modules/portfolio/utils/plan";
import { DEFAULT_TARGET, TARGET_SYMBOLS, type Target } from "@/modules/portfolio/types/portfolio";
import { cx } from "@/utils/cx";
import { ChangePreview } from "@/modules/target/components/change-preview";
import { TargetRow } from "@/modules/target/components/target-row";

/** The `/target` screen: set the share of each asset, see the trades that would follow, then save. */
export default function TargetScreen() {
  const { balances, target, setTarget, priceOf } = usePortfolio();
  const toast = useToast();
  const [draft, setDraft] = useState<Target>(target);

  const sum = TARGET_SYMBOLS.reduce((s, t) => s + (Number(draft[t]) || 0), 0);
  const liveUnavailable = true;
  const ok = sum === 100;
  const rows = useMemo(() => driftRows(balances, draft, priceOf), [balances, draft, priceOf]);
  const plan = useMemo(() => buildPlan(rows, priceOf), [rows, priceOf]);
  const preset = TARGET_PRESETS.find((p) => TARGET_SYMBOLS.every((t) => Number(draft[t]) === p.target[t]))?.label ?? "";
  const dirty = TARGET_SYMBOLS.some((t) => draft[t] !== target[t]);

  if (liveUnavailable) {
    return (
      <Card className="mx-auto my-10 max-w-130">
        <EmptyState icon="target" title="Target needs the on-chain program">
          Targets drive rebalance orders, and the SAMA program is not deployed on this cluster yet.
        </EmptyState>
      </Card>
    );
  }

  const set = (symbol: string, value: number) => setDraft((d) => ({ ...d, [symbol]: Math.min(100, Math.max(0, Math.round(value) || 0)) }));

  return (
    <div className="mx-auto w-full max-w-250">
      <h1 className="text-[26px] font-semibold tracking-tight">Target</h1>
      <p className="mt-1 mb-5 text-sm text-t2">Set the share of each asset you want to hold. Rebalance brings you back to it.</p>
      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-4 max-[900px]:grid-cols-1">
        <Card>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Target weights</h2>
            <Segmented label="Presets" value={preset} onChange={(label) => setDraft({ ...TARGET_PRESETS.find((p) => p.label === label)!.target })} options={TARGET_PRESETS.map((p) => ({ value: p.label, label: p.label }))} />
          </div>
          {TARGET_SYMBOLS.map((symbol) => (
            <TargetRow key={symbol} symbol={symbol} value={Number(draft[symbol]) || 0} now={rows.find((r) => r.symbol === symbol)?.current ?? 0} plan={ok ? plan : null} onChange={(v) => set(symbol, v)} />
          ))}
          <div className={cx("mt-3 flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-[13px]", ok ? "bg-field" : "bg-[color-mix(in_srgb,var(--neg)_12%,transparent)]")}>
            <span>
              Total <b className={cx("tabular-nums", ok ? "text-pos" : "text-neg")}>{sum}%</b>
            </span>
            <span className={ok ? "text-t3" : "text-neg"}>{ok ? "Adds up to 100%." : `Total is ${sum}%. Bring it to 100% to save.`}</span>
          </div>
          <div className="mt-3.5 flex flex-wrap gap-2">
            <Button
              variant="primary"
              disabled={!ok || !dirty}
              onClick={() => {
                setTarget(draft);
                toast.show("Target saved");
              }}
            >
              Save target
            </Button>
            <Button variant="ghost" onClick={() => setDraft({ ...DEFAULT_TARGET })}>
              Reset
            </Button>
          </div>
        </Card>
        <ChangePreview ok={ok} plan={plan} rows={rows} />
      </div>
    </div>
  );
}
