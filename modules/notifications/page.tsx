"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { alertAge, clearAlerts, useAlerts } from "@/modules/notifications/utils/alerts";

/** The `/notifications` screen. On phones the bell opens this instead of a popover. */
export default function NotificationsScreen() {
  const router = useRouter();
  const alerts = useAlerts();
  return (
    <div className="mx-auto w-full max-w-160 phone:pt-[calc(0.75rem+env(safe-area-inset-top))]">
      <div className="mb-4 flex items-center gap-2">
        <button
          type="button"
          aria-label="Back"
          onClick={() => router.back()}
          className="grid size-10 place-items-center rounded-full bg-s2 text-t1 transition active:scale-95"
        >
          <Icon name="chev-left" size={20} />
        </button>
        <h1 className="flex-1 text-[26px] font-semibold tracking-tight">Notifications</h1>
        {alerts.length > 0 && (
          <button
            type="button"
            onClick={() => clearAlerts(alerts)}
            className="h-9 rounded-full bg-s2 px-4 text-sm font-medium transition active:scale-95"
          >
            Clear all
          </button>
        )}
      </div>
      {alerts.length ? (
        <div className="flex flex-col gap-2">
          {alerts.map((a) => (
            <Link
              key={a.id}
              href={a.href}
              target={a.href.startsWith("https://") ? "_blank" : undefined}
              rel="noreferrer"
              className="flex items-start gap-3 rounded-2xl bg-s1 p-4 transition active:bg-s2"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-s2 text-t2">
                <Icon name={a.icon} size={18} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col leading-snug">
                <b className="text-[15px] font-semibold">{a.title}</b>
                <small className="mt-0.5 text-[13px] text-t2">{a.detail}</small>
              </span>
              <span className="shrink-0 text-xs text-t3">{alertAge(a.minutesAgo)}</span>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState icon="bell" title="You're all caught up">
          Matches, Circles opening and rebalance prompts show here.
        </EmptyState>
      )}
    </div>
  );
}
