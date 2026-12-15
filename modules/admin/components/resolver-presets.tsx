import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cx } from "@/utils/cx";
import type { PresetRequest, ResolverConfig, ResolverPolicy } from "../types/admin";

const stages = { direct: "Direct", ring: "3-wallet ring", counter: "Bots" };
const summary = (p: ResolverPolicy) => `${p.label} · ${p.counterFillPct}% bot cap`;

type Props = {
  config: ResolverConfig;
  wallets: number;
  busy: boolean;
  error?: string;
  onApply: (request: PresetRequest) => void;
};

export function ResolverPresets({ config, wallets, busy, error, onApply }: Props) {
  const { current, saved, previous, presets, revision } = config;
  const [selected, select] = useState(saved.id);
  const preview = presets.find((p) => p.id === selected) ?? saved;
  const apply = (preset: string) => onApply({ action: "resolver-preset", preset, revision });

  return (
    <section aria-label="Resolver presets" className="my-5 border-y border-bd py-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3" role="status">
        <div>
          <div className="text-xs text-t3">
            {current ? `Current round #${current.round}` : "Current round"}
          </div>
          <p className="mt-1 text-sm font-semibold">
            {current ? summary(current.policy) : "No active round"}
          </p>
          {current && current.policy.counterFillPct > 0 && !current.wallets && (
            <p className="text-xs text-warn">No resolver wallets in this round.</p>
          )}
        </div>
        <div>
          <div className="text-xs text-t3">Saved for next round</div>
          <p className="mt-1 text-sm font-semibold text-match">{summary(saved)}</p>
        </div>
      </div>

      <fieldset disabled={busy}>
        <legend className="text-base font-semibold">Matching preset</legend>
        <p className="mt-1 text-sm text-t2">
          Each step uses the remaining amount. The bot cap is a percentage of the original order. Actual fills
          depend on available orders and confirmed transfers.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {presets.map((p) => (
            <label
              key={p.id}
              className={cx(
                "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 focus-within:ring-2 focus-within:ring-match",
                selected === p.id ? "border-match bg-matchsoft" : "border-bd hover:bg-hov",
              )}
            >
              <input
                type="radio"
                name="resolver-preset"
                value={p.id}
                checked={selected === p.id}
                onChange={() => select(p.id)}
                className="mt-1 size-4 shrink-0 accent-match"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center justify-between gap-x-2">
                  <span className="text-sm font-semibold">{p.label}</span>
                  <span className="text-xs tabular-nums text-t2">{p.counterFillPct}% cap</span>
                </span>
                <span className="mt-1 block text-xs text-t2">
                  {p.id === "volume"
                    ? "Compare direct and 3-wallet priority, then fill remaining orders with bots"
                    : p.stages.map((stage) => stages[stage]).join(" → ")}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {!wallets && preview.counterFillPct > 0 && (
        <p className="mt-3 text-sm text-warn">
          Resolver agents is set to 0. Set it above 0 in Settings to allow bot fills.
        </p>
      )}
      {preview.id === "classic" && (
        <p className="mt-3 text-sm text-warn">
          Bots only skips peer matching. Without an available bot, the order stays unmatched.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="primary" disabled={busy || selected === saved.id} onClick={() => apply(selected)}>
          Apply for next round
        </Button>
        {previous && (
          <>
            <Button disabled={busy} onClick={() => apply("previous")}>
              Restore previous
            </Button>
            <span className="text-xs text-t2">{summary(previous)}</span>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-neg">
          {error}
        </p>
      )}
      <p className="mt-3 text-xs text-t3">
        Presets affect new rounds only. Wallet counts and heartbeat settings stay unchanged.
      </p>
    </section>
  );
}
