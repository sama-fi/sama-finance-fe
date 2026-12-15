"use client";

import { useRef, useState } from "react";
import { useMotionValueEvent, useScroll } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "@/components/icons/icon";
import { NetworkBadge } from "@/components/shell/network-badge";
import { IconButton } from "@/components/ui/button";
import { WalletButton } from "@/components/wallet/wallet-button";
import { JobPill } from "@/modules/match/components/job-pill";
import { NotificationsMenu } from "@/modules/notifications/components/notifications-menu";
import { TopbarSearch } from "@/modules/search/components/topbar-search";
import { SettingsDialog } from "@/modules/settings/components/settings-dialog";
import { cx } from "@/utils/cx";

/** Phone tab screens that show the app header. Other pages get a back bar, or draw their own header. */
const PHONE_ROOTS = ["/", "/markets", "/circles", "/activity"];
const PHONE_OWN_HEADER = ["/match", "/notifications"];
const PHONE_BARE = ["/swap", "/rebalance"];

/** True while the person scrolls down, so the bar can slide away. Scrolling up, stopping, or being near the top brings it back. */
function useHideOnScroll(): boolean {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const idle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    clearTimeout(idle.current);
    if (y < 80 || y < prev) {
      setHidden(false);
      return;
    }
    if (y > prev + 4) setHidden(true);
    idle.current = setTimeout(() => setHidden(false), 350);
  });
  return hidden;
}

/**
 * Desktop: search in the middle, notifications, settings and wallet on the right.
 * Phone: app header (wallet identity, round bell and settings) on the tab screens only; deeper pages show a back button.
 */
export function Topbar() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const root = PHONE_ROOTS.includes(pathname);
  const ownHeader = PHONE_OWN_HEADER.includes(pathname);
  const bare = PHONE_BARE.includes(pathname);
  const hidden = useHideOnScroll();
  const slide = cx(
    "phone:transition-transform phone:duration-300 phone:ease-out",
    hidden && "phone:-translate-y-full",
  );
  return (
    <>
      {bare && <div className="hidden phone:block phone:h-[calc(0.75rem+env(safe-area-inset-top))]" />}
      {!root && !ownHeader && !bare && (
        <div
          className={cx(
            "hidden h-14 items-center phone:h-[calc(3.5rem+env(safe-area-inset-top))] phone:pt-[env(safe-area-inset-top)] bg-bg px-4 phone:bg-transparent phone:backdrop-blur-md phone:sticky phone:top-0 phone:z-30 phone:flex",
            slide,
          )}
        >
          <button
            type="button"
            aria-label="Back"
            onClick={() => router.back()}
            className="grid size-10 place-items-center rounded-full bg-s2 text-t1 transition active:scale-95"
          >
            <Icon name="chev-left" size={20} />
          </button>
        </div>
      )}
      <header
        className={cx(
          "sticky top-0 z-30 grid h-16 grid-cols-[minmax(0,1fr)_minmax(0,360px)_minmax(0,1fr)] items-center gap-3 bg-bg px-6 phone:flex phone:h-[calc(4rem+env(safe-area-inset-top))] phone:gap-2 phone:bg-transparent phone:pt-[env(safe-area-inset-top)] phone:px-4 phone:backdrop-blur-md",
          !root && "phone:hidden",
          slide,
        )}
      >
        <div className="phone:hidden" />
        <div className="phone:hidden">
          <TopbarSearch />
        </div>
        <div className="flex items-center justify-end gap-1.5 phone:w-full phone:gap-2">
          <NotificationsMenu />
          <IconButton
            label="Settings"
            className="phone:size-10 phone:rounded-full phone:bg-s2"
            onClick={() => setSettingsOpen(true)}
          >
            <Icon name="settings" />
          </IconButton>
          <JobPill />
          <NetworkBadge />
          <WalletButton />
        </div>
        {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
      </header>
    </>
  );
}
