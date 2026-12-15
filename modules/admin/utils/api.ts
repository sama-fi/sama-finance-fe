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
