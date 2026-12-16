"use client";

import { CircleSearch } from "./components/circle-search";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ShowMore } from "@/modules/explorer/components/show-more";
import { useSession } from "@/components/wallet/session-context";
import { Icon } from "@/components/icons/icon";
import { buttonClass } from "@/components/ui/button";
import { CreateCircleModal } from "./components/create-circle-modal";
import { useOpeningSoon } from "./hooks/useOpeningSoon";
import { OpeningSoon } from "./components/opening-soon";
import { SavingsNote } from "./components/saved-fees";
import { CircleList } from "./components/circle-list";
import { SkeletonList } from "@/components/ui/skeleton";
import { CirclesStats } from "./components/circles-stats";
import { CirclesToolbar } from "./components/circles-toolbar";
import { useCircles } from "./hooks/useCircles";
import type { CircleSort, CircleTab, CircleView } from "./types/circles";
import { filterCircles, sortCircles, totals } from "./utils/circles";

/** The `/circles` screen: headline figures, Circles opening soon, and every Circle to browse. */
export default function CirclesPage() {
  const opening = useOpeningSoon();
  const [creating, setCreating] = useState(false);
  const [tab, setTab] = useState<CircleTab>("all");
  const [sort, setSort] = useState<CircleSort>("matched");
  const [view, setView] = useState<CircleView>("list");

  const { circles: all, isPending } = useCircles();
  const { address } = useSession();
  // "Your pairs" are the Circles this wallet created: the indexer records the payer of each creation fee.
  const CIRCLES = useMemo(
    () => all.map((c) => ({ ...c, mine: !!address && c.creator === address })),
    [all, address],
  );
  const [shown, setShown] = useState(60);
  useEffect(() => setShown(60), [tab, sort]);
  const list = useMemo(() => sortCircles(filterCircles(CIRCLES, tab), sort), [CIRCLES, tab, sort]);
  const { matched, swaps } = totals(CIRCLES);

  return (
    <div className="mx-auto w-full max-w-300">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-[26px] font-semibold tracking-tight">Circles</h1>
          <p className="mt-1 text-sm text-t2">
            A circle is everyone swapping between the same two tokens. When two people go opposite ways, SAMA
            matches them directly at the market price.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className={buttonClass({})} onClick={() => setCreating(true)}>
            <Icon name="circles" size={16} />
            Create a Circle
          </button>
          <Link href="/swap" className={buttonClass({ variant: "primary" })}>
            <Icon name="plus" size={16} />
            Start a swap
          </Link>
        </div>
      </div>
      <CircleSearch />
      <CirclesStats matched={matched} swaps={swaps} circles={CIRCLES.length} loading={isPending} />
      <div className="my-4">
        <OpeningSoon circles={opening} loading={opening.loading} />
      </div>
      <CirclesToolbar
        tab={tab}
        onTab={setTab}
        counts={{ all: CIRCLES.length, yours: CIRCLES.filter((c) => c.mine).length }}
        sort={sort}
        onSort={setSort}
        view={view}
        onView={setView}
      />
      <SavingsNote />
      {isPending ? (
        <SkeletonList rows={8} />
      ) : list.length ? (
        <>
          <CircleList circles={list.slice(0, shown)} view={view} />
          <ShowMore
            shown={Math.min(shown, list.length)}
            total={list.length}
            onMore={() => setShown((n) => n + 60)}
          />
        </>
      ) : (
        <p className="py-6 text-t3">
          {tab === "yours"
            ? "You have not created a Circle yet. Press Create a Circle to open one."
            : "No pairs yet."}
        </p>
      )}
      {creating && (
        <CreateCircleModal existing={new Set(all.map((c) => c.id))} onClose={() => setCreating(false)} />
      )}
    </div>
  );
}
