"use client";

import Link from "next/link";
import { Icon } from "@/components/icons/icon";
import { clockTime } from "@/lib/format";
import { SkeletonLines } from "@/components/ui/skeleton";
import { brief } from "@/modules/portfolio/utils/describe";
import type { Activity } from "@/modules/portfolio/types/portfolio";
import { cx } from "@/utils/cx";

const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

/** The three latest history lines. Each opens the activity list. */
export function RecentActivity({
  activities,
  now,
  pending,
}: {
  activities: Activity[];
  now: number;
  pending?: boolean;
}) {
  return (
    <section>
      <h2 className="mt-7 mb-2 text-lg font-semibold">Recent activity</h2>
      {pending && activities.length === 0 ? (
        <SkeletonLines lines={3} />
      ) : activities.length === 0 ? (
        <p className="text-[13px] text-t3">No activity yet.</p>
      ) : (
        activities.slice(0, 3).map((a) => {
          const b = brief(a);
          return (
            <Link
              key={a.id}
              href="/activity"
              className="group flex w-full items-center gap-3 rounded-xl py-2 text-left"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-s2 text-t2">
                <Icon name={b.icon} size={16} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="text-sm font-semibold transition-colors group-hover:text-ac">{b.title}</b>
                <small className="flex items-center gap-1.5 text-[12.5px] text-t2">
                  <i className={cx("size-1.5 rounded-full", b.bad ? "bg-neg" : "bg-pos")} />
                  {b.status}
                </small>
              </span>
              <span className="shrink-0 text-xs text-t2">
                {sameDay(a.ts, now)
                  ? clockTime(a.ts)
                  : new Date(a.ts).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              </span>
            </Link>
          );
        })
      )}
    </section>
  );
}
