import type { MarketTab, StockRange } from "../types/market";

export const MARKET_TABS: Array<{ value: MarketTab; label: string }> = [
  { value: "traded", label: "Most traded" },
  { value: "gain", label: "Top gainers" },
  { value: "lose", label: "Top losers" },
  { value: "matched", label: "Most matched" },
  { value: "yours", label: "Your stocks" },
];

/** Points, volatility, axis labels, and how the 1D change scales over the range. */
export const STOCK_RANGES: Record<
  StockRange,
  { points: number; volatility: number; scale: number; offset: number }
> = {
  "1D": { points: 48, volatility: 0.012, scale: 1, offset: 0 },
  "1W": { points: 42, volatility: 0.03, scale: 1.8, offset: 1.1 },
  "1M": { points: 60, volatility: 0.05, scale: 3, offset: 2.4 },
  "1Y": { points: 73, volatility: 0.11, scale: 9, offset: 18 },
};
export const STOCK_RANGE_KEYS = Object.keys(STOCK_RANGES) as StockRange[];

/** One plain sentence per stock, finishing "<name> ...". */
export const STOCK_DESCRIPTIONS: Record<string, string> = {
  NVDA: "designs GPUs and AI chips used in data centers, gaming and cars",
  TSLA: "makes electric cars, batteries and solar energy products",
  AAPL: "makes the iPhone, Mac and iPad, and runs services like the App Store",
  MSFT: "makes Windows and Office, and runs the Azure cloud",
  META: "runs Facebook, Instagram and WhatsApp",
  NFLX: "runs a streaming service for films and series",
  AMZN: "runs an online store and the AWS cloud",
  GOOGL: "is the parent of Google, YouTube and Google Cloud",
  PLTR: "builds data analysis software for governments and companies",
  COIN: "runs a crypto exchange in the US",
  MSTR: "is a software company that holds a large amount of bitcoin",
  AMD: "designs processors and graphics chips for PCs and data centers",
  HOOD: "runs a trading app for stocks and crypto",
  AVGO: "makes chips and infrastructure software",
  ORCL: "makes database software and runs a cloud",
  INTC: "designs and makes processors",
  UBER: "runs ride-hailing and food delivery apps",
  SHOP: "builds software for online stores",
  CRM: "makes customer relationship software",
  V: "runs a card payments network",
  MA: "runs a card payments network",
  PYPL: "runs online payments and the Venmo app",
  MCD: "runs fast-food restaurants around the world",
};
