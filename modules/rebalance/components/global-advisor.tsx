"use client";

import Link from "next/link";
import { useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "@/components/icons/icon";
import { useSession } from "@/components/wallet/session-context";
import { usePhone } from "@/lib/hooks/use-phone";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { AdvisorCard } from "@/modules/rebalance/components/advisor-card";
import { useMarketRead } from "@/modules/rebalance/hooks/useMarketRead";
import { useRebalanceReview } from "@/modules/rebalance/hooks/useRebalanceReview";

/** Screens where a chat bar would be in the way. */
const HIDDEN = ["/admin", "/assistant"];

/** Everything the advisor reads: the wallet's mix, the plan, the market read and what to do when the person acts. */
export function useAdvisor() {
  const { ready, address } = useSession();
  const { balances, target, setTarget, priceOf } = usePortfolio();
  const { rows, plan, trigger } = useRebalanceReview();
  const router = useRouter();
  const path = usePathname();
  const untracked = useMemo(
    () =>
      Object.entries(balances)
        .filter(([symbol]) => !(symbol in target))
        .map(([symbol, amount]) => ({ symbol, usd: amount * priceOf(symbol) }))
        .filter((u) => u.usd >= 1),
    [balances, target, priceOf],
  );
  const { market, loading } = useMarketRead(rows, priceOf);
  const input = useMemo(
    () => ({ rows, plan, target, untracked, market, review: trigger }) as const,
    [rows, plan, target, untracked, market, trigger],
  );
  const sum = rows.reduce((s, r) => s + r.target, 0);
  return {
    available: ready && !!address && sum === 100,
    input,
    loading,
    onApplyTarget: setTarget,
    onReview: () => {
      if (path?.startsWith("/rebalance")) {
        document.getElementById("order-review")?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else router.push("/rebalance");
    },
  };
}

/**
 * The Smart advice bar on every product screen once a wallet is connected, so the person can ask about prices, Circles,
 * indicators and news from anywhere. On a phone it is a button that opens the assistant as a screen of its own.
 */
export function GlobalAdvisor() {
  const advisor = useAdvisor();
  const path = usePathname();
  const phone = usePhone();
  if (!advisor.available || HIDDEN.some((p) => path?.startsWith(p))) return null;
  if (phone)
    return (
      <Link
        href="/assistant"
        aria-label="Open Smart advice"
        className="fixed right-4 bottom-[calc(88px+env(safe-area-inset-bottom))] z-40 grid size-12 place-items-center rounded-full border border-cardbd bg-[color-mix(in_srgb,var(--s1)_92%,transparent)] text-t1 shadow-[0_10px_30px_rgba(0,0,0,.45)] backdrop-blur-xl transition active:scale-95"
      >
        <Icon name="robot" size={20} />
      </Link>
    );
  return (
    <AdvisorCard
      floating
      input={advisor.input}
      marketLoading={advisor.loading}
      onApplyTarget={advisor.onApplyTarget}
      onReview={advisor.onReview}
    />
  );
}

/** The assistant as a screen of its own. On a phone it covers everything, bottom bar included, with a back button. */
export function AssistantScreen() {
  const advisor = useAdvisor();
  const router = useRouter();
  return (
    <div className="phone:fixed phone:inset-0 phone:z-50 phone:flex phone:flex-col phone:bg-bg phone:pt-[env(safe-area-inset-top)] phone:pb-[env(safe-area-inset-bottom)] desk:mx-auto desk:h-[calc(100dvh-9rem)] desk:max-w-160">
      <div className="flex h-14 shrink-0 items-center gap-3 px-3 desk:hidden">
        <button
          type="button"
          aria-label="Back"
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
          className="grid size-10 place-items-center rounded-full bg-s2 text-t1 transition active:scale-95"
        >
          <Icon name="chev-left" size={18} />
        </button>
        <b className="text-[15px] font-semibold">Smart advice</b>
      </div>
      <div className="min-h-0 flex-1 px-4 pb-3 desk:px-0 desk:pb-0">
        {advisor.available ? (
          <AdvisorCard
            page
            input={advisor.input}
            marketLoading={advisor.loading}
            onApplyTarget={advisor.onApplyTarget}
            onReview={advisor.onReview}
          />
        ) : (
          <p className="p-4 text-sm text-t2">
            Connect a wallet and set a target that adds up to 100% to use Smart advice.
          </p>
        )}
      </div>
    </div>
  );
}
