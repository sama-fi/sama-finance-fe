"use client";

import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { ConsensusGauge } from "@/components/ui/consensus-gauge";
import { Skeleton, SkeletonLines } from "@/components/ui/skeleton";
import { price } from "@/lib/format";
import { FUNDAMENTALS_MAP } from "@/modules/rebalance/utils/fundamentals-map";
import type { AnalystData } from "@/modules/market/types/analysts";
import { cx } from "@/utils/cx";

async function fetchAnalysts(symbol: string, signal?: AbortSignal): Promise<AnalystData | null> {
  const res = await fetch(`/api/stocks/${encodeURIComponent(symbol)}/analysts`, { signal });
  return res.ok ? ((await res.json()) as AnalystData) : null;
}

/** The 12-month target against today's price, on one track. */
function TargetBar({ target, today }: { target: NonNullable<AnalystData["target"]>; today: number }) {
  const t = target.consensus;
  const move = today > 0 ? (t / today - 1) * 100 : null;
  const lo0 = Math.min(target.low ?? t, t, today),
    hi0 = Math.max(target.high ?? t, t, today);
  const pad = (hi0 - lo0) * 0.12 || hi0 * 0.05;
  const lo = lo0 - pad,
    hi = hi0 + pad;
  const at = (v: number) => `${(((v - lo) / (hi - lo)) * 100).toFixed(2)}%`;
  return (
    <div>
      <div className="text-[13px] text-t2">12-month target</div>
      <div className="mt-1 flex flex-wrap items-center gap-2.5">
        <b className="text-2xl font-semibold tabular-nums">{price(t)}</b>
        {move != null && (
          <span
            className={cx(
              "rounded-lg px-2 py-0.5 text-[13px] font-semibold tabular-nums",
              move >= 0
                ? "bg-[color-mix(in_srgb,var(--pos)_16%,transparent)] text-pos"
                : "bg-[color-mix(in_srgb,var(--neg)_16%,transparent)] text-neg",
            )}
          >
            {move >= 0 ? "+" : ""}
            {move.toFixed(2)}%
          </span>
        )}
      </div>
      <div
        className="relative mt-7 h-1.5 rounded-full bg-t1/10"
        role="img"
        aria-label={`Target ${price(t)}, today ${price(today)}`}
      >
        <i
          className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-s1 bg-[#a3e635]"
          style={{ left: at(t) }}
        />
        {today > 0 && (
          <i
            className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-s1 bg-t1"
            style={{ left: at(today) }}
          />
        )}
      </div>
      <div className="mt-4 flex items-start justify-between text-[13px]">
        <div>
          <div className="flex items-center gap-1.5 text-t2">
            <i className="size-2 rounded-full bg-[#a3e635]" />
            Target
          </div>
          <b className="font-semibold tabular-nums">{price(t)}</b>
        </div>
        {today > 0 && (
          <div className="text-right">
            <div className="flex items-center justify-end gap-1.5 text-t2">
              <i className="size-2 rounded-full bg-t1" />
              Today
            </div>
            <b className="font-semibold tabular-nums">{price(today)}</b>
          </div>
        )}
      </div>
      {(target.low != null || target.high != null) && (
        <p className="mt-3 text-xs text-t3">
          Analysts&apos; targets range from {target.low != null ? price(target.low) : "n/a"} to{" "}
          {target.high != null ? price(target.high) : "n/a"}.
        </p>
      )}
    </div>
  );
}

const quarter = (iso: string) =>
  new Date(iso + "T00:00:00")
    .toLocaleDateString("en-US", { month: "short", year: "2-digit" })
    .replace(" ", " '");

/** Reported EPS against what analysts expected, quarter by quarter: a hollow ring for the estimate, a filled one for the actual. */
function EpsChart({ data }: { data: NonNullable<AnalystData["earnings"]> }) {
  const rows = data.reported;
  if (!rows.length) return null;
  const beats = rows.filter((r) => r.actual >= r.estimate).length;
  const all = rows.flatMap((r) => [r.estimate, r.actual]);
  const min = Math.min(0, ...all),
    max = Math.max(...all);
  const top = max + (max - min) * 0.15 || 1;
  const W = 600,
    H = 190,
    L = 54,
    R = 20,
    T = 14,
    B = 34;
  const y = (v: number) => T + (1 - (v - min) / (top - min)) * (H - T - B);
  const x = (i: number) => L + ((i + 0.5) / rows.length) * (W - L - R);
  const ticks = [min, (min + top) / 2, top];
  return (
    <Card>
      <h3 className="text-base font-semibold">Earnings per share</h3>
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2 text-[13px] text-t2">
        <span>
          Beat estimates{" "}
          <b className="font-semibold text-t1">
            {beats} of last {rows.length}
          </b>
        </span>
        <span className="flex items-center gap-3.5 text-t3">
          <span className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-full border border-t3" />
            Estimate
          </span>
          <span className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-full bg-t1" />
            Actual
          </span>
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-3 w-full"
        role="img"
        aria-label={`Earnings per share against estimates for the last ${rows.length} quarters`}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="stroke-t1/10" strokeDasharray="4 5" />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-t3" fontSize={12}>
              ${v.toFixed(2)}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const beat = r.actual >= r.estimate;
          return (
            <g key={r.date}>
              <line
                x1={x(i)}
                x2={x(i)}
                y1={y(r.estimate)}
                y2={y(r.actual)}
                className={beat ? "stroke-t1/25" : "stroke-neg/50"}
                strokeWidth={2}
              />
              <circle cx={x(i)} cy={y(r.estimate)} r={8} className="fill-s1 stroke-t3" strokeWidth={2} />
              <circle cx={x(i)} cy={y(r.actual)} r={10} className={beat ? "fill-t1" : "fill-neg"}>
                <title>{`${quarter(r.date)}: actual $${r.actual.toFixed(2)}, estimate $${r.estimate.toFixed(2)}`}</title>
              </circle>
              <path
                d={
                  beat
                    ? `M ${x(i) - 4} ${y(r.actual)} l 3 3.2 l 5.4 -6`
                    : `M ${x(i) - 3.5} ${y(r.actual) - 3.5} l 7 7 m 0 -7 l -7 7`
                }
                className={beat ? "stroke-s1" : "stroke-white"}
                fill="none"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text x={x(i)} y={H - 10} textAnchor="middle" className="fill-t2" fontSize={12.5}>
                {quarter(r.date)}
              </text>
            </g>
          );
        })}
      </svg>
      {data.next && (
        <p className="mt-1 text-xs text-t3">
          Next report{" "}
          {new Date(data.next.date + "T00:00:00").toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
          {data.next.estimate != null ? `, analysts expect $${data.next.estimate.toFixed(2)} per share` : ""}.
        </p>
      )}
    </Card>
  );
}

/** The analyst data for a token's company; null while loading or when there is none. Shared so one request serves every reader. */
export function useAnalysts(symbol: string) {
  const covered = symbol.toUpperCase() in FUNDAMENTALS_MAP;
  return useQuery({
    queryKey: ["stock-analysts", symbol.toUpperCase()],
    queryFn: ({ signal }) => fetchAnalysts(symbol, signal),
    enabled: covered,
    staleTime: 3_600_000,
    retry: false,
  });
}

/** "Analysts & earnings": what analysts think of the company behind the token, and how its earnings compare with their estimates. Hidden when there is no data. */
export function StockAnalysts({ symbol, livePrice }: { symbol: string; livePrice: number }) {
  const covered = symbol.toUpperCase() in FUNDAMENTALS_MAP;
  const q = useAnalysts(symbol);
  if (!covered) return null;
  if (q.isPending)
    return (
      <Card>
        <Skeleton className="h-6 w-44" />
        <SkeletonLines lines={4} className="mt-4" />
      </Card>
    );
  const d = q.data;
  if (!d) return null;
  const rt = d.ratings;
  return (
    <section aria-labelledby="analysts-heading" className="flex flex-col gap-4">
      {(rt || d.target) && (
        <Card>
          <h2 id="analysts-heading" className="text-lg font-semibold">
            Analysts &amp; earnings
          </h2>
          <h3 className="mt-3 mb-3 text-[15px] font-medium text-t2">Analyst ratings</h3>
          <div
            className={cx(
              "grid gap-x-10 gap-y-7 rounded-xl border border-cardbd p-5",
              rt && d.target ? "grid-cols-2 max-[760px]:grid-cols-1" : "grid-cols-1",
            )}
          >
            {rt && (
              <div>
                <div className="mb-2 text-[13px] text-t2">Consensus ({rt.analysts} analysts)</div>
                <ConsensusGauge
                  className="mx-auto"
                  value={rt.value}
                  counts={[rt.strongSell, rt.sell, rt.hold, rt.buy, rt.strongBuy]}
                />
              </div>
            )}
            {d.target && <TargetBar target={d.target} today={livePrice} />}
          </div>
          <p className="mt-3 text-[11.5px] text-t3">
            Analyst opinions from {d.source}, for the company&apos;s shares, not the token. They are opinions,
            not a forecast or advice.
          </p>
        </Card>
      )}
      {d.earnings && <EpsChart data={d.earnings} />}
    </section>
  );
}
