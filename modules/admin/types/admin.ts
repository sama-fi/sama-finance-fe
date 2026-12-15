export type BotSettings = {
  paused: boolean;
  minRings: number;
  maxRings: number;
  minUsd: number;
  maxUsd: number;
  pauseMinS: number;
  pauseMaxS: number;
  windowS: number;
  targetCircles: number;
  threeLegShare: number;
  agents: number;
  counterAgents: number;
  counterFillPct?: number;
  coverPairs: number;
};
export type ResolveStatus =
  "partial" | "unmatched" | "received" | "matching" | "settled" | "failed" | "rejected" | "missed";
export type ResolveRecord = {
  at: number;
  owner: string;
  pair: string;
  round: number | null;
  status: ResolveStatus;
  reason: string;
  ms: number;
};
export type ResolverPolicy = {
  id: string;
  label: string;
  stages: ("direct" | "ring" | "counter")[];
  counterFillPct: number;
};
export type ResolverConfig = {
  presets: ResolverPolicy[];
  revision: number;
  saved: ResolverPolicy;
  previous: ResolverPolicy | null;
  current: { round: number; policy: ResolverPolicy; wallets: number } | null;
};
export type ResolverStats = {
  config?: ResolverConfig;
  partial?: number;
  unmatched?: number;
  received: number;
  settled: number;
  failed: number;
  rejected: number;
  missed: number;
  pending: number;
  avg_latency_s: number;
  success_pct: number | null;
  counter_agents: number;
  recent: ResolveRecord[];
};
export type BotWallet = { kind: "bot" | "counter" | "keeper" | "matcher"; address: string; sol: number };
export type BotStatus = {
  running: boolean;
  paused: boolean;
  uptime_s: number;
  settings: BotSettings;
  stats: {
    rounds: number;
    rings: number;
    userOrders: number;
    userRings: number;
    errors: number;
    lastError: string;
    lastRoundAt: number;
  };
  universe: number;
  tradable: string[];
  circles: { covered: number; target: number; unvisited: number };
  resolver: ResolverStats;
  batch: { no: number; phase: string; closes_at: number; user_rings: number } | null;
  balances: { at: number; admin: number; payer: number; items: BotWallet[] };
  funding: { admin: string; payer: string };
  rpc: { host: string; custom: boolean };
  program: string;
  cluster: string;
  log: string[];
};
export type PresetRequest = { action: "resolver-preset"; preset: string; revision: number };
export type BotControl =
  | PresetRequest
  | { action: "pause" | "resume" | "refresh" }
  | { action: "settings"; settings: Partial<BotSettings> }
  | { action: "rpc"; url: string }
  | { action: "fund"; amount: number; source: "airdrop" | "payer" };
