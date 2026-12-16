"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SkeletonRow } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ResponsiveSegmented } from "@/components/ui/sheet-select";
import { dayLabel } from "@/lib/format-time";
import type { Activity } from "@/modules/portfolio/types/portfolio";
import { cx } from "@/utils/cx";
import { ActivityDetail } from "@/modules/activity/components/activity-detail";
import { ActivityRow } from "@/modules/activity/components/activity-row";

type Tab = "all" | "swaps" | "rebalances" | "transfers" | "failed";
const TABS: Array<{ value: Tab; label: string }> = [
  { value: "all", label: "All" },
  { value: "swaps", label: "Swaps" },
  { value: "rebalances", label: "Rebalances" },
  { value: "transfers", label: "Transfers" },
  { value: "failed", label: "Failed" },
];
const KINDS: Record<Tab, Activity["kind"][]> = {
  all: ["swap", "rebalance", "deposit", "withdraw", "faucet", "tx"],
  failed: ["swap", "rebalance", "tx"],
  swaps: ["swap"],
  rebalances: ["rebalance"],
  transfers: ["deposit", "withdraw", "faucet"],
};

/** The `/activity` screen: every swap, rebalance and transfer, grouped by day. */
export default function ActivityScreen() {
  const { activities, isLoading } = usePortfolio();
  const [tab, setTab] = useState<Tab>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const now = useMemo(() => Date.now(), []);

  const groups = useMemo(() => {
    const out: Array<{ label: string; items: Activity[] }> = [];
    for (const a of activities.filter(
      (x) =>
        KINDS[tab].includes(x.kind) &&
        (tab !== "failed" || (x.kind === "tx" ? x.status === "failed" : "failed" in x && !!x.failed)),
    )) {
      const label = dayLabel(a.ts, now);
      const group = out.find((g) => g.label === label);
      if (group) group.items.push(a);
      else out.push({ label, items: [a] });
    }
    return out;
  }, [activities, tab, now]);

  const opened = activities.find((a) => a.id === openId);
  const word = tab === "all" ? "activity" : tab;

  return (
    <div className="mx-auto w-full max-w-250">
      <h1 className="text-[26px] font-semibold tracking-tight">Activity</h1>
      <p className="mt-1 mb-5 text-sm text-t2">Every swap, rebalance and transaction from this wallet, with its real status.</p>
      <ResponsiveSegmented label="Filter" value={tab} onChange={setTab} options={TABS} className="mb-3" />
      <Card flush>
        {isLoading && !activities.length ? (
          <div role="status" aria-label="Loading" className="px-2 py-2">
            {Array.from({ length: 6 }, (_, i) => (
              <SkeletonRow key={i} />
            ))}
          </div>
        ) : groups.length ? (
          groups.map((g) => (
            <div key={g.label}>
              <div className={cx("px-2 pt-3.5 pb-1 text-xs font-medium text-t3")}>{g.label}</div>
              {g.items.map((a) => (
                <ActivityRow key={a.id} activity={a} now={now} onOpen={() => setOpenId(a.id)} />
              ))}
            </div>
          ))
        ) : (
          <EmptyState
            icon="activity"
            title={`No ${word} yet`}
            action={
              <Link
                href={tab === "rebalances" ? "/rebalance" : "/swap"}
                className={buttonClass({ size: "sm" })}
              >
                {tab === "rebalances" ? "Go to Rebalance" : "Make a swap"}
              </Link>
            }
          >
            {tab === "rebalances"
              ? "When you rebalance, each run shows here with its trades."
              : "Your swaps and transfers will show here."}
          </EmptyState>
        )}
      </Card>
      {opened && <ActivityDetail activity={opened} onClose={() => setOpenId(null)} />}
    </div>
  );
}
