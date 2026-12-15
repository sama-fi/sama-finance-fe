"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SkeletonPage } from "@/components/ui/skeleton";
import { Icon } from "@/components/icons/icon";
import { TokenLogo } from "@/components/token/token-logo";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { KeyValue } from "@/components/ui/key-value";
import { money, tokenAmountPrecise } from "@/lib/format";
import { useCircles } from "@/modules/circles/hooks/useCircles";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { usePortfolio } from "@/modules/portfolio/components/portfolio-provider";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { StockAbout } from "../components/stock-about";
import { StockChart } from "../components/stock-chart";
import { StockFundamentals } from "../components/stock-fundamentals";
import { StockFinancials, StockKeyStats, StockSignals } from "../components/stock-key-stats";
import { StockAnalysts } from "../components/stock-analysts";
import { StockGlance, type StockTab } from "../components/stock-glance";
import { StockTabs } from "../components/stock-tabs";
import { FUNDAMENTALS_MAP } from "@/modules/rebalance/utils/fundamentals-map";
import { StockNews } from "../components/stock-news";
import { StockCircles, StockStats } from "../components/stock-side";
import { cx } from "@/utils/cx";

/** The `/markets/[symbol]` screen: price chart, about, and the Circles and stats around it. */
export default function StockPage({ symbol }: { symbol: string }) {
  const searchParams = useSearchParams();
  const { balanceOf } = usePortfolio();
  const { bySymbol, isLoading } = useAssets();
  const { circles: allCircles } = useCircles();
  const found = bySymbol[symbol.toUpperCase()];
  const stock = found && found.kind === "stock" ? found : undefined;

  if (isLoading) return <SkeletonPage rows={4} />;

  // SOL is not a SAMA market (it pays network fees and has no Circle), but it has a real price, chart and balance.
  if (found?.symbol === "SOL") {
    const sol = found;
    const heldSol = balanceOf("SOL");
    return (
      <div className="mx-auto w-full max-w-300">
        <Link
          href="/markets"
          className="mb-4 inline-flex items-center gap-1 text-[13px] font-medium text-t2 hover:text-t1"
        >
          <Icon name="chev-left" size={18} />
          Markets
        </Link>
        <div className="mb-5 flex flex-wrap items-center gap-3.5">
          <TokenLogo symbol="SOL" size={48} />
          <div className="min-w-0 flex-1">
            <h1 className="text-[26px] leading-tight font-semibold tracking-tight">Solana</h1>
            <span className="text-sm text-t2">SOL · network fee token</span>
          </div>
          <div className="flex gap-2 phone:w-full phone:[&>*]:flex-1">
            <Link href="/send" className={buttonClass({ variant: "primary" })}>
              Send
            </Link>
            <Link href="/receive" className={buttonClass({})}>
              Receive
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] items-start gap-4 max-[900px]:grid-cols-1">
          <StockChart stock={sol} />
          <div className="flex flex-col gap-4">
            <Card>
              <h2 className="mb-1.5 text-lg font-semibold">About SOL</h2>
              <p className="text-sm text-t2">
                SOL pays the network fee and the rent for the accounts your orders create. It is not traded in
                SAMA and has no Circle, so there is no swap for it here.
              </p>
              <KeyValue label="Reference price">CoinGecko</KeyValue>
              <KeyValue label="Your balance">
                {heldSol ? `${tokenAmountPrecise(heldSol, "SOL")} SOL` : "None"}
              </KeyValue>
              {heldSol > 0 && <KeyValue label="Value">{money(heldSol * sol.price)}</KeyValue>}
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (!stock) {
    return (
      <Card className="mx-auto my-10 max-w-130">
        <EmptyState
          icon="markets"
          title="Stock not found"
          action={
            <Link href="/markets" className={buttonClass({})}>
              Back to Markets
            </Link>
          }
        >
          We do not list {symbol}. Pick one from the Markets list.
        </EmptyState>
      </Card>
    );
  }

  const held = balanceOf(stock.symbol);
  const circles = allCircles.filter((c) => c.a === stock.symbol || c.b === stock.symbol).slice(0, 8);
  const tabs: StockTab[] = [
    "overview",
    "stats",
    "analysis",
    ...(stock.symbol.toUpperCase() in FUNDAMENTALS_MAP ? (["company"] as StockTab[]) : []),
    "news",
  ];
  const tab = tabs.find((item) => item === searchParams.get("tab")) ?? "overview";
  function setTab(next: StockTab) {
    if (next === tab) return;
    const url = new URL(window.location.href);
    if (next === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.pushState(null, "", url);
  }

  return (
    <div className="mx-auto w-full max-w-300">
      <Link
        href="/markets"
        className="mb-4 inline-flex items-center gap-1 text-[13px] font-medium text-t2 hover:text-t1"
      >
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
          <Link
            href={`/swap?from=USDC&to=${stock.symbol}`}
            className={cx(buttonClass({ variant: "primary" }))}
          >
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
        <div className="flex min-w-0 flex-col gap-4">
          <StockChart stock={stock} />
          <StockTabs tabs={tabs} value={tab} onChange={setTab} />
          <div
            id="stock-panel"
            role="tabpanel"
            aria-labelledby={`tab-${tab}`}
            className="flex flex-col gap-4"
          >
            {tab === "overview" && (
              <>
                <StockGlance symbol={stock.symbol} livePrice={stock.price} onOpen={setTab} />
                <StockAbout stock={stock} circles={circles} />
              </>
            )}
            {tab === "stats" && (
              <>
                <StockKeyStats symbol={stock.symbol} livePrice={stock.price} />
                <StockFundamentals symbol={stock.symbol} />
              </>
            )}
            {tab === "analysis" && (
              <>
                <StockSignals symbol={stock.symbol} />
                <StockAnalysts symbol={stock.symbol} livePrice={stock.price} />
              </>
            )}
            {tab === "company" && <StockFinancials symbol={stock.symbol} />}
            {tab === "news" && <StockNews symbol={stock.symbol} />}
          </div>
        </div>
        <div className="flex flex-col gap-4 min-[901px]:sticky min-[901px]:top-6">
          <StockStats stock={stock} held={held} />
          <StockCircles symbol={stock.symbol} circles={circles} />
        </div>
      </div>
    </div>
  );
}
