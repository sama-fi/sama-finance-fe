/** What the analysts section shows, in one shape whatever the data provider is. Every part may be missing. */
export type AnalystData = {
  ratings: {
    analysts: number;
    strongBuy: number;
    buy: number;
    hold: number;
    sell: number;
    strongSell: number;
    /** 1 (strong sell) to 5 (strong buy), the count-weighted mean. */
    value: number;
    label: "Strong sell" | "Sell" | "Hold" | "Buy" | "Strong buy";
  } | null;
  /** 12-month price targets, in USD. */
  target: { consensus: number; high: number | null; low: number | null } | null;
  earnings: {
    /** The last reported quarters, oldest first. */
    reported: Array<{ date: string; estimate: number; actual: number }>;
    next: { date: string; estimate: number | null } | null;
  } | null;
  source: string;
  /** ISO time the provider data was read. */
  asOf: string;
};
