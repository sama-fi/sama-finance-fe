import { env } from "@/lib/env";
import type { BotControl, BotStatus } from "../types/admin";

const base = () => `${env.apiUrl.replace(/\/$/, "")}/v1/bot/admin`;
const KEY = "sama-admin-token";

export const adminToken = {
  get: () => (typeof window === "undefined" ? "" : (window.sessionStorage.getItem(KEY) ?? "")),
  set: (v: string) => (v ? window.sessionStorage.setItem(KEY, v) : window.sessionStorage.removeItem(KEY)),
};

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${base()}${path}`, {
    ...init,
    headers: { "content-type": "application/json", "x-admin-token": adminToken.get() },
    cache: "no-store",
  });
  const j = (await res.json().catch(() => ({}))) as { data?: T; error?: string };
  if (res.status === 401) throw Object.assign(new Error("Wrong admin token."), { code: 401 });
  if (!res.ok || !j.data) throw new Error(j.error ?? `Request failed (${res.status})`);
  return j.data;
}

export const getBotStatus = () => call<BotStatus>("/status");
export const controlBots = (c: BotControl) =>
  call<BotStatus>("/control", { method: "POST", body: JSON.stringify(c) });

export type PoolSyncStatus = {
  running: boolean;
  trigger: string | null;
  intervalS: number;
  thresholdBps: number;
  lastError: string | null;
  pools: { total: number; withinThreshold: number; medianBps: number; maxBps: number; measuredAt: number } | null;
  lastRun: {
    at: number;
    durationMs: number;
    trigger: string;
    checked: number;
    synced: number;
    failed: number;
    failures: Array<{ symbol: string; error: string }>;
    biggest: Array<{ symbol: string; beforeBps: number; afterBps: number }>;
  } | null;
};

/** The pool price keeper (pool-sync service), reached through nginx at /v1/poolsync with the same admin token. */
async function poolCall(path: string, init?: RequestInit): Promise<PoolSyncStatus> {
  const res = await fetch(`${env.apiUrl.replace(/\/$/, "")}/v1/poolsync${path}`, {
    ...init,
    headers: { "x-admin-token": adminToken.get() },
    cache: "no-store",
  });
  const j = (await res.json().catch(() => ({}))) as { data?: PoolSyncStatus; error?: string };
  if (res.status === 401) throw Object.assign(new Error("Wrong admin token."), { code: 401 });
  if (!res.ok || !j.data) throw new Error(j.error ?? `Pool sync is not reachable (${res.status})`);
  return j.data;
}

export const getPoolSync = () => poolCall("/status");
export const runPoolSync = () => poolCall("/sync", { method: "POST" });
