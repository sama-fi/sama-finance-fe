"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons/icon";
import { buttonClass } from "@/components/ui/button";
import { useToast } from "@/components/shell/toast-provider";
import { OpeningSoon } from "./components/opening-soon";
import { CircleList } from "./components/circle-list";
import { CirclesStats } from "./components/circles-stats";
import { CirclesToolbar } from "./components/circles-toolbar";
import { CIRCLES } from "./constants/circles";
import type { CircleSort, CircleTab, CircleView } from "./types/circles";
import { filterCircles, sortCircles, totals } from "./utils/circles";

/** The `/circles` screen: headline figures, Circles opening soon, and every Circle to browse. */
export default function CirclesPage() {
  const toast = useToast();
  const [tab, setTab] = useState<CircleTab>("all");
  const [sort, setSort] = useState<CircleSort>("matched");
  const [view, setView] = useState<CircleView>("list");

  const list = useMemo(() => sortCircles(filterCircles(CIRCLES, tab), sort), [tab, sort]);
  const { matched, swaps } = totals(CIRCLES);

  return (
    <div className="mx-auto w-full max-w-300">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-[26px] font-semibold tracking-tight">Circles</h1>
          <p className="mt-1 text-sm text-t2">A circle is everyone swapping between the same two tokens. When two people go opposite ways, SAMA matches them directly at the market price.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className={buttonClass({})} onClick={() => toast.show("Starting a Circle needs the program, which is not connected to this build yet.")}>
            <Icon name="circles" size={16} />
            Start a Circle
          </button>
          <Link href="/swap" className={buttonClass({ variant: "primary" })}>
            <Icon name="plus" size={16} />
            Start a swap
          </Link>
        </div>
      </div>
      <CirclesStats matched={matched} swaps={swaps} circles={CIRCLES.length} savedPct={0.31} />
      <div className="my-4">
        <OpeningSoon circles={[]} />
      </div>
      <CirclesToolbar tab={tab} onTab={setTab} counts={{ all: CIRCLES.length, yours: CIRCLES.filter((c) => c.mine).length }} sort={sort} onSort={setSort} view={view} onView={setView} />
      {list.length ? <CircleList circles={list} view={view} /> : <p className="py-6 text-t3">No pairs yet.</p>}
    </div>
  );
}
