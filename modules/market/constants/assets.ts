import type { Asset } from "@/modules/swap/types/swap";

/**
 * Static asset metadata. The live list comes from `GET /v1/assets` and prices from CoinGecko
 * through the API; none of these figures are market data.
 */
const STOCK_ROWS: Array<[symbol: string, name: string, price: number, change24h: number, volumeM: number, matchedM: number]> = [
  ["NVDA", "NVIDIA", 1225.63, 6.09, 48.2, 3.58],
  ["TSLA", "Tesla", 372.5, 2.65, 39.6, 2.62],
  ["AAPL", "Apple", 333.05, 3.4, 31.4, 2.05],
  ["MSFT", "Microsoft", 512.36, 0.42, 22.7, 1.31],
  ["META", "Meta", 702.15, -0.88, 19.8, 1.12],
  ["NFLX", "Netflix", 1036.95, 3.05, 18.9, 1.48],
  ["AMZN", "Amazon", 241.8, 0.27, 18.1, 0.98],
  ["GOOGL", "Alphabet", 318.42, 1.12, 17.3, 1.09],
  ["PLTR", "Palantir", 182.44, 3.25, 15.9, 0.88],
  ["COIN", "Coinbase", 318.7, 4.61, 14.6, 0.94],
  ["MSTR", "Strategy", 402.15, 5.38, 13.2, 0.71],
  ["AMD", "AMD", 214.3, -2.47, 11.4, 0.62],
  ["HOOD", "Robinhood", 128.9, 3.94, 9.8, 0.55],
  ["AVGO", "Broadcom", 338.25, 0.96, 8.7, 0.41],
  ["ORCL", "Oracle", 236.1, -1.21, 6.9, 0.32],
  ["INTC", "Intel", 36.42, -3.06, 5.4, 0.21],
  ["UBER", "Uber", 92.6, 0.58, 4.1, 0.27],
  ["SHOP", "Shopify", 158.3, -0.74, 3.9, 0.22],
  ["CRM", "Salesforce", 262.8, -1.48, 3.2, 0.18],
  ["V", "Visa", 348.7, 0.21, 2.6, 0.12],
  ["MA", "Mastercard", 571.4, 0.34, 2.2, 0.09],
  ["PYPL", "PayPal", 71.25, -2.12, 1.9, 0.1],
  ["MCD", "McDonald's", 301.55, -0.39, 0.9, 0.05],
];

const USDC: Asset = { symbol: "USDC", name: "USD Coin", price: 1, change24h: 0, volume24h: 0, matched24h: 0 };

export const ASSETS: Asset[] = [
  USDC,
  ...STOCK_ROWS.map(([symbol, name, price, change24h, volumeM, matchedM]) => ({ symbol, name, price, change24h, volume24h: volumeM * 1e6, matched24h: matchedM * 1e6 })),
];

export const ASSET_BY_SYMBOL: Record<string, Asset> = Object.fromEntries(ASSETS.map((a) => [a.symbol, a]));

/** Demo wallet balances (raw UI amounts). Live mode reads these from the wallet through RPC. */
