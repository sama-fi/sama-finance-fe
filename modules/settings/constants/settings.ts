import type { Theme } from "@/lib/theme/theme";
import type { Settings, Slippage, TrackMode } from "../types/settings";

export const SETTINGS_KEY = "sama.settings";

export const DEFAULT_SETTINGS: Settings = {
  slip: "0.5",
  wait: 5,
  track: "button",
  jup: true,
  nSwap: true,
  nPartial: true,
  nRebal: true,
  nAgent: true,
  nPrice: false,
  hide: false,
};

export const THEME_OPTIONS: Array<{ value: Theme; label: string }> = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
  { value: "system", label: "System" },
];

export const SLIPPAGE_OPTIONS: Array<{ value: Slippage; label: string }> = [
  { value: "0.1", label: "0.1%" },
  { value: "0.5", label: "0.5%" },
  { value: "1.0", label: "1.0%" },
  { value: "auto", label: "Auto" },
];

export const WAIT_OPTIONS: Array<{ value: "1" | "3" | "5"; label: string }> = [
  { value: "1", label: "1 min" },
  { value: "3", label: "3 min" },
  { value: "5", label: "5 min" },
];

export const TRACK_OPTIONS: Array<{ value: TrackMode; label: string }> = [
  { value: "button", label: "Show in the button" },
  { value: "full", label: "Open details" },
];

export const NOTIFICATION_ROWS: Array<{ key: "nSwap" | "nPartial" | "nRebal" | "nAgent" | "nPrice"; label: string; hint?: string }> = [
  { key: "nSwap", label: "Swap complete" },
  { key: "nPartial", label: "Partial matches" },
  { key: "nRebal", label: "Rebalance reminders" },
  { key: "nAgent", label: "Ring matches", hint: "Notify me when a potential Circle partner is found." },
  { key: "nPrice", label: "Price alerts", hint: "When a stock you hold moves 5% in a day." },
];
