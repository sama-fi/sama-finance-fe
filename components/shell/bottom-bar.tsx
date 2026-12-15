"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons/icon";
import { BOTTOM_NAV, isActive } from "@/lib/nav";

const tab =
  "relative flex flex-1 flex-col items-center rounded-full px-1 py-1.5 text-[11px] font-semibold text-t1 transition-colors aria-[current=page]:text-ac active:scale-95";

/**
 * Phone tab bar: a floating dark glass capsule with white filled icons and bold labels. A capsule highlight slides under the
 * current tab, as on iOS. There is no sidebar on phones: other screens open from here, from search and from links.
 */
export function BottomBar() {
  const pathname = usePathname();
  return (
    <nav
      className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-35 hidden items-center gap-0 rounded-full border border-white/10 bg-[color-mix(in_srgb,var(--s1)_70%,transparent)] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,.12),0_12px_36px_rgba(0,0,0,.5)] backdrop-blur-xl backdrop-saturate-150 phone:flex"
      aria-label="Main"
    >
      {BOTTOM_NAV.map((item) => {
        const active = isActive(pathname, {
          href: item.href,
          also: item.swap ? ["/rebalance", "/orders"] : undefined,
        });
        return (
          <Link key={item.href} href={item.href} className={tab} aria-current={active ? "page" : undefined}>
            {active && (
              <motion.span
                layoutId="bottom-tab-pill"
                className="absolute inset-0 rounded-full bg-white/10"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative flex flex flex-col items-center gap-0.5">
              <Icon name={item.icon} size={24} />
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
