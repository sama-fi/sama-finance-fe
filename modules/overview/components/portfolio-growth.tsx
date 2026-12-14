"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Icon } from "@/components/icons/icon";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { money } from "@/lib/format";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { getWalletFlows } from "@/modules/overview/utils/api";
import { rebalanceEffect } from "@/modules/overview/utils/rebalance-effect";
import { useMasked } from "@/modules/settings/utils/settings";
import { cx } from "@/utils/cx";

const signed = (n: number) => `${n >= 0 ? "+" : "−"}${money(Math.abs(n))}`;

/**
 * Proof of what swapping with SAMA did for this wallet: the value today of what it received minus the value today of what
 * it gave up, across every settled swap. Kept compact; volume is one small figure because it shows activity, not results.
 */
export function PortfolioGrowth({ address }: { address: string }) {
  const mask = useMasked();
  const { priceOf, bySymbol } = useAssets();
  const label = (symbol: string) => bySymbol[symbol]?.label ?? symbol;
  const flows = useQuery({ queryKey: ["wallet-flows", address], queryFn: ({ signal }) => getWalletFlows(address, signal), staleTime: 60_000, refetchInterval: 90_000, retry: 1 });
  const effect = flows.data ? rebalanceEffect(flows.data.pairs, priceOf) : null;
  const priced = effect?.effectPct != null;
  const up = (effect?.effectUsd ?? 0) >= 0;
  const chips = effect ? [...effect.byAsset.filter((a) => a.usd > 0).slice(0, 2), ...effect.byAsset.filter((a) => a.usd < 0).slice(-1)] : [];

  return (
    <Card className="px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[13px] font-medium text-t2">Growth from SAMA</h2>
        <Link href="/activity" className="inline-flex items-center gap-1 text-xs font-semibold text-act hover:underline">
          Activity <Icon name="chev-right" size={12} />
        </Link>
      </div>

      {flows.isPending ? (
        <Skeleton className="mt-2 h-6 w-32" />
      ) : flows.isError || !effect ? (
        <p className="mt-1.5 text-[13px] text-t2">
          Could not load your swaps. <button type="button" className="font-semibold text-act" onClick={() => void flows.refetch()}>Retry</button>
        </p>
      ) : effect.count === 0 ? (
        <p className="mt-1.5 text-[13px] text-t2">No settled swaps yet. Your first swap or rebalance shows its result here.</p>
      ) : (
        <>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2 tabular-nums">
            <span className={cx("text-[22px] leading-tight font-semibold tracking-tight", !priced ? "text-t1" : up ? "text-pos" : "text-neg")}>{priced ? mask(signed(effect.effectUsd)) : "Not priced yet"}</span>
            {priced && <span className={cx("text-[13px] font-semibold", up ? "text-pos" : "text-neg")}>{mask(`${up ? "+" : "−"}${Math.abs(effect.effectPct!).toFixed(2)}%`)}</span>}
            <span className="text-xs text-t3">vs not swapping</span>
          </p>
          <p className="mt-0.5 text-xs text-t2">
            {effect.count} {effect.count === 1 ? "swap" : "swaps"} · {mask(money(effect.volumeUsd))} traded
            {priced && <> · gave up {mask(money(effect.keptUsd))}, got {mask(money(effect.heldUsd))}</>}
          </p>
          {chips.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {chips.map((c) => (
                <span key={c.symbol} className={cx("rounded-full bg-s2 px-1.5 py-px text-[11px] font-semibold tabular-nums", c.usd >= 0 ? "text-pos" : "text-neg")}>
                  {label(c.symbol)} {mask(signed(c.usd))}
                </span>
              ))}
            </div>
          )}
          <p className="mt-1.5 text-[11px] leading-snug text-t3">
            Value today of what you received minus what you gave up. It follows price moves, so it can fall as well as rise.
            {effect.unpriced > 0 ? ` ${effect.unpriced} swaps left out: no price right now.` : ""}
          </p>
        </>
      )}
    </Card>
  );
}
