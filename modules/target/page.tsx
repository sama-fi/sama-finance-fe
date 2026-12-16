"use client";

import { useMemo, useState } from "react";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { useToast } from "@/components/shell/toast-provider";
import { Button } from "@/components/ui/button";
import { Dropdown } from "@/components/ui/dropdown";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { TokenPicker } from "@/modules/swap/components/token-picker";
import { Icon } from "@/components/icons/icon";
import { money } from "@/lib/format";
import { buildPlan, driftRows, TARGET_PRESETS } from "@/modules/portfolio/utils/plan";
import { DEFAULT_TARGET, type Target } from "@/modules/portfolio/types/portfolio";
import { roundShares, suggestTarget } from "@/modules/rebalance/utils/advisor";
import { cx } from "@/utils/cx";
import { useRouter } from "next/navigation";
import { AdvisorCard } from "@/modules/rebalance/components/advisor-card";
import { useMarketRead } from "@/modules/rebalance/hooks/useMarketRead";
import { AllocationBar } from "@/modules/target/components/allocation-bar";
import { ChangePreview } from "@/modules/target/components/change-preview";
import { TargetRow } from "@/modules/target/components/target-row";

/** The `/target` screen: set the share of each asset, see the trade each one causes, then save. */
export default function TargetScreen() {
  const { balances, target, setTarget, priceOf, balanceOf } = usePortfolio();
  const { assets } = useAssets();
  const [picking, setPicking] = useState(false);
  const toast = useToast();
  const [draft, setDraft] = useState<Target>(target);

  const symbols = Object.keys(draft);
  const sum = symbols.reduce((s, t) => s + (Number(draft[t]) || 0), 0);
  const ok = sum === 100;
  const rows = useMemo(() => driftRows(balances, draft, priceOf), [balances, draft, priceOf]);
  const plan = useMemo(() => buildPlan(rows, priceOf), [rows, priceOf]);
  const preset =
    TARGET_PRESETS.find(
      (p) =>
        Object.keys(p.target).length === symbols.length &&
        symbols.every((t) => Number(draft[t]) === p.target[t]),
    )?.label ?? "";
  const dirty =
    JSON.stringify(Object.entries(draft).sort()) !== JSON.stringify(Object.entries(target).sort());
  const addable = assets.filter((a) => a.tradable && a.symbol !== "SOL" && !(a.symbol in draft));
  const walletUsd = rows.reduce((s, r) => s + r.value, 0);

  const router = useRouter();
  const { market, loading: marketLoading } = useMarketRead(rows, priceOf);
  const suggestion = useMemo(() => suggestTarget(draft, market), [draft, market]);
  const untracked = useMemo(
    () =>
      Object.entries(balances)
        .filter(([symbol]) => !(symbol in draft))
        .map(([symbol, amount]) => ({ symbol, usd: amount * priceOf(symbol) }))
        .filter((u) => u.usd >= 1),
    [balances, draft, priceOf],
  );
  const advisorInput = useMemo(
    () => ({ rows, plan, target: draft, untracked, market }),
    [rows, plan, draft, untracked, market],
  );

  const set = (symbol: string, value: number) =>
    setDraft((d) => ({
      ...d,
      [symbol]: Math.min(100, Math.max(0, Math.round(value) || 0)),
    }));
  const left = 100 - sum;
  /** Under 100: the rest goes to USDC. Over 100: every share shrinks in proportion. */
  const fix = () => {
    if (left > 0) return setDraft((d) => ({ ...d, USDC: (Number(d.USDC) || 0) + left }));
    const keys = Object.keys(draft);
    const shares = roundShares(
      keys.map((k) => ((Number(draft[k]) || 0) / sum) * 100),
      100,
    );
    setDraft(Object.fromEntries(keys.map((k, i) => [k, shares[i]!])));
  };

  return (
    <div className="w-full">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight">Target</h1>
          <p className="mt-1 text-sm text-t2">How much of your mix each asset should be.</p>
        </div>
        {walletUsd > 0 && (
          <div className="text-right leading-tight">
            <small className="block text-xs text-t3">Tracked value</small>
            <b className="text-lg font-semibold tabular-nums">{money(walletUsd)}</b>
          </div>
        )}
      </div>

      <div className="grid items-start gap-x-10 gap-y-6 grid-cols-[minmax(0,1fr)_380px] narrow:grid-cols-1">
        <div>
          <div className="mb-4 flex items-center gap-2">
            <Dropdown
              size="md"
              align="left"
              label="Target mix"
              value={preset || "Custom"}
              onChange={(label) => {
                const p = TARGET_PRESETS.find((x) => x.label === label);
                if (p) setDraft({ ...p.target });
              }}
              options={[
                ...TARGET_PRESETS.map((p) => ({
                  value: p.label,
                  label: p.label,
                })),
                { value: "Custom", label: "Custom" },
              ]}
            />
            <button
              type="button"
              disabled={!suggestion}
              title={
                suggestion
                  ? "Steadier stocks get a bigger share; your USDC share stays"
                  : marketLoading
                    ? "Reading prices…"
                    : "Already weighted by risk, or fewer than two stocks with price history"
              }
              onClick={() => {
                setDraft(suggestion!);
                toast.show("Shares set by risk. Review, then save.");
              }}
              className="inline-flex h-10 items-center rounded-xl bg-field px-3.5 text-[13px] font-semibold whitespace-nowrap text-t1 transition hover:bg-hov focus-visible:ring-2 focus-visible:ring-ac focus-visible:outline-none active:scale-95 disabled:cursor-not-allowed disabled:text-t3 disabled:hover:bg-field disabled:active:scale-100"
            >
              {marketLoading && !market ? "Reading prices…" : "Suggest by risk"}
            </button>
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              onClick={() => setDraft({ ...DEFAULT_TARGET })}
            >
              Reset
            </Button>
          </div>

          <div className="flex flex-col gap-2">
            {symbols.map((symbol) => (
              <TargetRow
                key={symbol}
                symbol={symbol}
                value={Number(draft[symbol]) || 0}
                now={rows.find((r) => r.symbol === symbol)?.current ?? 0}
                rest={Math.max(0, 100 - (sum - (Number(draft[symbol]) || 0)))}
                plan={ok ? plan : null}
                onChange={(v) => set(symbol, v)}
                onRemove={
                  symbols.length > 1
                    ? () =>
                        setDraft((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== symbol)))
                    : undefined
                }
              />
            ))}
            <button
              type="button"
              onClick={() => setPicking(true)}
              disabled={!addable.length}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-bd text-sm font-medium text-t2 transition hover:border-t3 hover:text-t1 focus-visible:outline-2 focus-visible:outline-ac disabled:opacity-45"
            >
              <Icon name="plus" size={16} />
              Add an asset
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-4 sticky top-6 narrow:static">
          <aside className="h-fit rounded-[20px] border border-cardbd bg-s1 p-5">
            <div>
              <div className="mb-2 flex items-baseline justify-between gap-3 text-[13px]" aria-live="polite">
                <span className={cx(ok ? "text-t3" : "text-neg")}>
                  {ok ? "Ready to save" : left > 0 ? `${left}% left to assign` : `${-left}% over`}
                </span>
                <b className={cx("text-base font-semibold tabular-nums", ok ? "text-t1" : "text-neg")}>
                  {sum}%
                </b>
              </div>
              <AllocationBar
                parts={symbols.map((s) => ({
                  symbol: s,
                  pct: Number(draft[s]) || 0,
                }))}
              />
              {!ok && (
                <button
                  type="button"
                  onClick={fix}
                  className="mt-3 inline-flex h-8 items-center rounded-lg bg-field px-3 text-[13px] font-medium text-t1 transition hover:bg-hov focus-visible:outline-2 focus-visible:outline-ac"
                >
                  {left > 0 ? `Put the ${left}% in USDC` : "Scale every share down to 100%"}
                </button>
              )}
            </div>

            <div className="mt-5">
              <Button
                variant="primary"
                wide
                disabled={!ok || !dirty}
                onClick={() => {
                  setTarget(draft);
                  toast.show("Target saved");
                }}
              >
                {!ok ? `Total is ${sum}%, make it 100%` : dirty ? "Save target" : "Target saved"}
              </Button>
              <div className="mt-3">
                <ChangePreview ok={ok} plan={plan} hasFunds={walletUsd > 0} />
              </div>
            </div>
          </aside>
          {ok && walletUsd > 0 && (
            <AdvisorCard
              floating
              input={advisorInput}
              marketLoading={marketLoading}
              onApplyTarget={setDraft}
              onReview={() => router.push("/rebalance")}
            />
          )}
        </div>
      </div>

      {picking && (
        <TokenPicker
          title="Add to target"
          assets={addable}
          current=""
          balance={balanceOf}
          onPick={(sym) => setDraft((d) => ({ ...d, [sym]: 0 }))}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}
