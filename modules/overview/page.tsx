"use client";

import { LatestNews } from "@/modules/market/components/latest-news";

import Link from "next/link";
import { useMemo } from "react";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { useSession } from "@/components/wallet/session-context";
import { env } from "@/lib/env";
import { buttonClass } from "@/components/ui/button";
import { SkeletonList } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { AssetTable, type AssetLine } from "@/modules/overview/components/asset-table";
import { QuickActions } from "@/modules/overview/components/quick-actions";
import { RecentActivity } from "@/modules/overview/components/recent-activity";
import { PortfolioGrowth } from "@/modules/overview/components/portfolio-growth";
import { FaucetButton } from "@/modules/faucet/components/faucet-button";
import { ValueHero } from "@/modules/overview/components/value-hero";

/** The `/` screen: value and chart, shortcuts, holdings against target, rebalance prompt, savings and recent history. */
export default function OverviewScreen() {
  const { balances, target, activities, priceOf, totalUsd, isLoading } = usePortfolio();
  const { ready, address, signIn } = useSession();
  const now = useMemo(() => Date.now(), []);

  const lines: AssetLine[] = useMemo(
    () =>
      Object.entries(balances)
        .filter(([, amount]) => amount > 0)
        .map(([symbol, amount]) => ({
          symbol,
          amount,
          price: priceOf(symbol),
          value: amount * priceOf(symbol),
          target: target[symbol] ?? 0,
        }))
        .sort((a, b) => Number(a.symbol === "USDC") - Number(b.symbol === "USDC") || b.value - a.value),
    [balances, target, priceOf],
  );

  const connected = ready && !!address;
  // Until the wallet SDK has loaded we cannot tell signed-in from signed-out, so show placeholders instead of "Not connected".
  const loading = !ready || (connected && isLoading);
  const emptyHint = !connected
    ? "Connect a wallet to see your holdings."
    : loading
      ? `Reading your wallet on Solana ${env.cluster}…`
      : `Nothing here yet. Send USDC or a tokenized stock on Solana ${env.cluster} to your address.`;

  return (
    <div className="mx-auto grid w-full max-w-350 grid-cols-[minmax(0,1fr)_380px] gap-x-10 pt-5 narrow:grid-cols-1">
      <ValueHero total={totalUsd} now={now} />
      <div className="self-center narrow:mt-6">
        <QuickActions />
      </div>
      <hr className="col-span-full mt-0 mb-5 border-0 border-t border-bd narrow:mt-5" />
      {loading && lines.length === 0 ? (
        <section>
          <h2 className="text-lg font-semibold">Your assets</h2>
          <SkeletonList rows={4} className="mt-3" />
        </section>
      ) : lines.length === 0 ? (
        <section>
          <h2 className="text-lg font-semibold">Your assets</h2>
          <Card className="mt-3">
            <EmptyState
              icon="portfolio"
              title={connected ? "No assets yet" : "Not connected"}
              action={
                connected ? (
                  <div className="flex gap-2">
                    <Link href="/receive" className={buttonClass({})}>
                      Show my address
                    </Link>
                    <FaucetButton />
                    <Link href="/markets" className={buttonClass({ variant: "primary" })}>
                      Browse markets
                    </Link>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={signIn}
                    disabled={!ready}
                    className={buttonClass({ variant: "primary" })}
                  >
                    {ready ? "Connect wallet" : "Loading…"}
                  </button>
                )
              }
            >
              {emptyHint}
            </EmptyState>
          </Card>
        </section>
      ) : (
        <AssetTable lines={lines} total={totalUsd} />
      )}
      <div className="narrow:mt-6">
        {connected && <PortfolioGrowth address={address} />}
        <RecentActivity activities={activities} now={now} pending={!ready} />
        <div className="mt-5">
          <LatestNews scope="home" />
        </div>
      </div>
    </div>
  );
}
