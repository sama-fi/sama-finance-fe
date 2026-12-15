"use client";

import Link from "next/link";
import { Icon } from "@/components/icons/icon";
import { IconButton } from "@/components/ui/button";
import { alertAge, clearAlerts, useAlerts } from "../utils/alerts";

const MENU_ID = "notifications-menu";

/**
 * Bell in the top bar. On desktop it opens a native popover of recent alerts; on phones it links to the
 * Notifications page. Clearing hides the alerts for this visit.
 */
export function NotificationsMenu() {
  const alerts = useAlerts();
  return (
    <>
      <span className="relative">
        <IconButton
          label="Notifications"
          popoverTarget={MENU_ID}
          aria-haspopup="dialog"
          className="phone:hidden"
        >
          <Icon name="bell" />
        </IconButton>
        <Link
          href="/notifications"
          aria-label="Notifications"
          className="hidden size-10 items-center justify-center rounded-full bg-s2 text-t2 transition active:scale-95 phone:inline-flex"
        >
          <Icon name="bell" />
        </Link>
        {alerts.length > 0 && (
          <i className="pointer-events-none absolute top-2 right-2 size-2 rounded-full bg-ac ring-2 ring-bg" />
        )}
      </span>
      <div
        id={MENU_ID}
        popover="auto"
        role="dialog"
        aria-label="Notifications"
        className="fixed inset-auto top-15 right-4 left-auto m-0 max-h-[calc(100dvh-80px)] overflow-auto w-[min(360px,calc(100vw-32px))] -translate-y-1.5 rounded-[18px] border border-bd bg-s1 p-2 text-t1 opacity-0 shadow-pop transition-[opacity,translate,display,overlay] transition-discrete duration-150 open:translate-y-0 open:opacity-100 starting:open:-translate-y-1.5 starting:open:opacity-0"
      >
        <div className="flex items-center justify-between px-2.5 pt-1.5 pb-2">
          <b className="text-[15px]">Notifications</b>
          {alerts.length > 0 && (
            <button
              type="button"
              onClick={() => clearAlerts(alerts)}
              className="text-[13px] font-medium text-t2 hover:text-t1"
            >
              Clear all
            </button>
          )}
        </div>
        {alerts.length ? (
          alerts.map((a) => (
            <Link
              key={a.id}
              href={a.href}
              target={a.href.startsWith("https://") ? "_blank" : undefined}
              rel="noreferrer"
              popoverTarget={MENU_ID}
              popoverTargetAction="hide"
              className="flex items-start gap-3 rounded-xl px-2.5 py-2.5 transition hover:bg-hov"
            >
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-s2 text-t2">
                <Icon name={a.icon} size={16} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col leading-snug">
                <b className="text-[13px] font-semibold">{a.title}</b>
                <small className="text-xs text-t2">{a.detail}</small>
              </span>
              <span className="shrink-0 text-xs text-t3">{alertAge(a.minutesAgo)}</span>
            </Link>
          ))
        ) : (
          <p className="px-2.5 pt-2 pb-4 text-[13px] text-t3">
            You&apos;re all caught up. Matches, Circles opening and rebalance prompts show here.
          </p>
        )}
      </div>
    </>
  );
}
