"use client";

import Link from "next/link";
import { usePhone } from "@/lib/hooks/use-phone";
import { TokenStack } from "@/components/token/token-logo";
import { money } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { cx } from "@/utils/cx";
import type { Circle, CircleView } from "../types/circles";
import { activityBars, agoLong, agoShort } from "../utils/circles";
import { SavedFees } from "./saved-fees";
import { CircleBadge } from "./circle-badge";

const COLS =
  "grid grid-cols-[minmax(0,2fr)_110px_70px_1fr_80px_96px_1fr_84px] items-center gap-3 max-[1100px]:grid-cols-[minmax(0,2fr)_110px_70px_96px_84px] max-[600px]:grid-cols-[minmax(0,1fr)_84px]";
const title = (c: Circle) => `${tokenLabel(c.a)} ↔ ${tokenLabel(c.b)}`;
const swapHref = (c: Circle) => `/swap?from=${c.a}&to=${c.b}`;
const swapBtn =
  "rounded-full bg-acsoft px-3 py-1.5 text-center text-[13px] font-semibold text-act transition hover:bg-ac hover:text-acink";

function Table({ circles }: { circles: Circle[] }) {
  return (
    <div
      role="table"
      aria-label="Circles"
      className="rounded-[20px] border border-cardbd bg-s1 px-3 py-2 phone:border-0 phone:bg-transparent phone:p-0"
    >
      <div role="row" className={cx(COLS, "px-2 pb-2 text-xs font-medium text-t3 phone:hidden")}>
        <span>Circle</span>
        <span className="max-[600px]:hidden">Activity</span>
        <span className="max-[600px]:hidden">People</span>
        <span className="max-[1100px]:hidden">Matched 24h</span>
        <span className="max-[1100px]:hidden">Fills 24h</span>
        <span className="max-[600px]:hidden">Saved 24h</span>
        <span className="max-[1100px]:hidden">Last match</span>
        <span />
      </div>
      {circles.map((c) => (
        <div
          key={c.id}
          role="row"
          className={cx(
            COLS,
            "relative rounded-xl border-t border-bd px-2 py-3 text-sm tabular-nums transition first:border-0 hover:bg-hov phone:mb-2 phone:rounded-2xl phone:border-0 phone:bg-s1 phone:px-4 phone:py-3.5",
          )}
        >
          <Link
            href={`/circles/${c.id}`}
            className="absolute inset-0 rounded-xl"
            aria-label={`Open Circle ${title(c)}`}
          />
          <span className="flex items-center gap-3">
            <TokenStack symbols={[c.a, c.b]} size={32} overlap="-ml-2.5" ring="ring-s1" />
            <span className="flex flex-col leading-tight">
              <b className="font-semibold">{title(c)}</b>
              <small className={cx("text-xs", c.mine ? "text-act" : "text-t3 min-[1100px]:hidden")}>
                {c.mine ? "Created by you" : `${c.swaps} ${c.swaps === 1 ? "fill" : "fills"} in 24h`}
              </small>
              <small className="hidden text-xs text-t2 max-[600px]:block">
                {money(c.matchedUsd, 0)} matched · Saved 24h <SavedFees circle={c} />
              </small>
            </span>
          </span>
          <span className="max-[600px]:hidden">
            <CircleBadge status={c.status} />
          </span>
          <span className="max-[600px]:hidden">{c.people}</span>
          <span className="max-[1100px]:hidden">{money(c.matchedUsd, 0)}</span>
          <span className="text-t2 max-[1100px]:hidden">{c.swaps}</span>
          <span className="max-[600px]:hidden">
            <SavedFees circle={c} />
          </span>
          <span className="text-t2 max-[1100px]:hidden">{agoLong(c.lastMinutes)}</span>
          <Link href={swapHref(c)} className={cx(swapBtn, "relative")}>
            Swap
          </Link>
        </div>
      ))}
    </div>
  );
}

function Cards({ circles }: { circles: Circle[] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3">
      {circles.map((c) => (
        <div
          key={c.id}
          className="relative flex flex-col gap-3 rounded-2xl border border-cardbd bg-s1 p-4 transition hover:bg-s2"
        >
          <Link
            href={`/circles/${c.id}`}
            className="absolute inset-0 rounded-2xl"
            aria-label={`Open Circle ${title(c)}`}
          />
          <div className="flex items-center gap-3">
            <TokenStack symbols={[c.a, c.b]} size={32} overlap="-ml-2.5" ring="ring-s1" />
            <span className="flex flex-1 flex-col leading-tight">
              <b className="font-semibold">{title(c)}</b>
              <small className="text-xs text-t3">{c.people} people</small>
            </span>
            <CircleBadge status={c.status} />
          </div>
          <div className="flex items-end justify-between gap-3">
            <span className="flex flex-col leading-tight">
              <small className="text-xs text-t3">Matched 24h</small>
              <b className="text-lg font-semibold tabular-nums">{money(c.matchedUsd, 0)}</b>
            </span>
            <span className="flex h-9 items-end gap-0.5" aria-hidden="true">
              {activityBars(c).map((b, i) => (
                <i
                  key={i}
                  style={{ height: `${b.height}%` }}
                  className={cx(
                    "w-1 rounded-full",
                    b.on ? "bg-match" : "bg-[color-mix(in_srgb,var(--t3)_45%,var(--s2))]",
                  )}
                />
              ))}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-sm tabular-nums">
            <span className="flex flex-col">
              <small className="text-xs text-t3">Fills 24h</small>
              <b>{c.swaps}</b>
            </span>
            <span className="flex flex-col">
              <small className="text-xs text-t3">Saved 24h</small>
              <b>
                <SavedFees circle={c} />
              </b>
            </span>
            <span className="flex flex-col">
              <small className="text-xs text-t3">Last</small>
              <b>{agoShort(c.lastMinutes)}</b>
            </span>
          </div>
          <Link href={swapHref(c)} className={cx(swapBtn, "relative")}>
            Swap in this circle
          </Link>
        </div>
      ))}
    </div>
  );
}

/** Circles as a table or as cards. */
export function CircleList({ circles, view }: { circles: Circle[]; view: CircleView }) {
  const phone = usePhone();
  return view === "cards" && !phone ? <Cards circles={circles} /> : <Table circles={circles} />;
}
