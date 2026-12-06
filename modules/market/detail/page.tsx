"use client";

import Link from "next/link";
import { Icon } from "@/components/icons/icon";
import { TokenLogo } from "@/components/token/token-logo";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { circlesWith } from "@/modules/circles/constants/circles";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { StockAbout } from "../components/stock-about";
import { StockChart } from "../components/stock-chart";
import { StockCircles, StockStats } from "../components/stock-side";
import { cx } from "@/utils/cx";

/** The `/markets/[symbol]` screen: price chart, about, and the Circles and stats around it. */
export default function StockPage({ symbol }: { symbol: string }) {
  const { balanceOf } = usePortfolio();
  const { bySymbol, isLoading } = useAssets();
  const found = bySymbol[symbol.toUpperCase()];
  const stock = found && found.kind === "stock" ? { ...found, spark: [] as number[] } : undefined;

  if (isLoading) return null;

  if (!stock) {
    return (
      <Card className="mx-auto my-10 max-w-130">
        <EmptyState icon="markets" title="Stock not found" action={<Link href="/markets" className={buttonClass({})}>Back to Markets</Link>}>
          We do not list {symbol}. Pick one from the Markets list.
        </EmptyState>
      </Card>
    );
  }

  const held = balanceOf(stock.symbol);
  const circles = circlesWith(stock.symbol);

  return (
    <div className="mx-auto w-full max-w-300">
      <Link href="/markets" className="mb-4 inline-flex items-center gap-1 text-[13px] font-medium text-t2 hover:text-t1">
        <Icon name="chev-left" size={18} />
        Markets
      </Link>
      <div className="mb-5 flex flex-wrap items-center gap-3.5">
        <TokenLogo symbol={stock.symbol} size={48} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight">{stock.name}</h1>
          <span className="text-sm text-t2">{tokenLabel(stock.symbol)} · tokenized stock on Solana</span>
        </div>
        <div className="flex gap-2 phone:w-full phone:[&>*]:flex-1">
          <Link href={`/swap?from=USDC&to=${stock.symbol}`} className={cx(buttonClass({ variant: "primary" }))}>
            <Icon name="swap" size={18} />
            Swap
          </Link>
          {held > 0 && (
            <Link href={`/swap?from=${stock.symbol}&to=USDC`} className={buttonClass({})}>
              Sell
            </Link>
          )}
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] items-start gap-4 max-[900px]:grid-cols-1">
        <div className="flex flex-col gap-4">
          <StockChart stock={stock} />
          <StockAbout stock={stock} circles={circles} />
        </div>
        <div className="flex flex-col gap-4">
          <StockStats stock={stock} held={held} />
          <StockCircles symbol={stock.symbol} circles={circles} />
        </div>
      </div>
    </div>
  );
}
