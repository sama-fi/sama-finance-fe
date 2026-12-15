import type { MarketTab, Stock } from "../types/market";

/** Search, tab filter and sort. `held` is the value each stock holds in the wallet, in USD. */
export function filterStocks(
  stocks: Stock[],
  opts: { query: string; tab: MarketTab; held: (symbol: string) => number },
): Stock[] {
  const q = opts.query.trim().toLowerCase();
  let list = stocks.filter(
    (s) => !q || s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q),
  );
  switch (opts.tab) {
    case "traded":
      return list.sort(
        (a, b) =>
          (b.submitted24h ?? b.fills24h ?? 0) - (a.submitted24h ?? a.fills24h ?? 0) ||
          b.matched24h - a.matched24h,
      );
    case "gain":
      return list.filter((s) => s.change24h > 0).sort((a, b) => b.change24h - a.change24h);
    case "lose":
      return list.filter((s) => s.change24h < 0).sort((a, b) => a.change24h - b.change24h);
    case "matched":
      return list.sort((a, b) => b.matched24h - a.matched24h);
    case "yours":
      list = list.filter((s) => opts.held(s.symbol) > 0);
      return list.sort((a, b) => opts.held(b.symbol) - opts.held(a.symbol));
  }
}
