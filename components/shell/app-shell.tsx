"use client";

import { useLocalFlag } from "@/lib/hooks/use-local-flag";
import { markRailCollapsed } from "@/lib/shell/rail";
import { BottomBar } from "@/components/shell/bottom-bar";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";

/** Sidebar + top bar + content (desktop), top bar + content + bottom bar (phone, no sidebar). The collapsed look is keyed off `<html data-collapsed>` (see `RAIL_BOOT_SCRIPT`). */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useLocalFlag("collapsed");

  return (
    <div>
      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={() => {
          setCollapsed(!collapsed);
          markRailCollapsed(!collapsed);
        }}
      />
      <div className="ml-55 min-h-screen transition-[margin] duration-200 desk:group-data-[collapsed]/app:ml-16 phone:ml-0">
        <Topbar />
        <main
          className="mx-auto max-w-310 px-6 min-[1440px]:has-[[data-trade-news]]:max-w-none pt-2 pb-30 outline-none phone:px-4 phone:pt-1 phone:pb-[calc(120px+env(safe-area-inset-bottom))]"
          id="view"
          tabIndex={-1}
        >
          {children}
        </main>
      </div>
      <BottomBar />
    </div>
  );
}
