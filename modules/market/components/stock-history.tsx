import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFetchChart } from "@/modules/indexer/hooks/useIndexer";
import type { Stock } from "../types/market";
import { Spark } from "./spark";

// The indexer caps each chart request at 14 symbols. Only fetch groups near the viewport.
function HistoryGroup({ stocks, offset, render }: { stocks: Stock[]; offset: number; render: Row }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    for (const child of Array.from(ref.current.children)) observer.observe(child);
    return () => observer.disconnect();
  }, []);
  const { data } = useFetchChart(visible ? stocks.map((s) => s.symbol) : [], "7");
  return (
    <div className="contents" ref={ref}>
      {stocks.map((s, i) => {
        const raw = data?.thin?.includes(s.symbol) ? [] : (data?.series[s.symbol] ?? []);
        const prices = raw.map((p) => p[1]).filter((v) => Number.isFinite(v) && v > 0);
        return render(
          s,
          offset + i,
          prices.length > 1 ? (
            <Spark data={prices} up={prices[prices.length - 1]! >= prices[0]!} className="size-full" />
          ) : (
            <span className="text-xs text-t3" aria-label="Seven-day chart unavailable">
              –
            </span>
          ),
        );
      })}
    </div>
  );
}

type Row = (s: Stock, index: number, history: ReactNode) => ReactNode;
export function StockHistory({ stocks, children }: { stocks: Stock[]; children: Row }) {
  return Array.from({ length: Math.ceil(stocks.length / 12) }, (_, i) => (
    <HistoryGroup key={i} offset={i * 12} stocks={stocks.slice(i * 12, i * 12 + 12)} render={children} />
  ));
}
