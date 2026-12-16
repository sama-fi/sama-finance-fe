import { env } from "@/lib/env";
import type { Envelope, ErrorBody } from "@/types/api";
import { ApiError } from "./errors";
import { tokenStore } from "./token-store";

const TIMEOUT_MS = 10_000;

type Query = Record<string, string | number | boolean | undefined | null>;
type Opts = {
  params?: Query;
  payload?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
  idempotencyKey?: string;
};

function url(path: string, params?: Query): string {
  const base = env.apiUrl.replace(/\/$/, "");
  const u = new URL(
    `${base}/v1${path}`,
    typeof window === "undefined" ? "http://localhost" : window.location.origin,
  );
  for (const [k, v] of Object.entries(params ?? {}))
    if (v !== undefined && v !== null && v !== "") u.searchParams.set(k, String(v));
  return base ? u.toString() : `${u.pathname}${u.search}`;
}

async function refreshTokens(): Promise<boolean> {
  const t = tokenStore.get();
  if (!t) return false;
  try {
    const res = await fetch(url("/auth/refresh"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refresh_token: t.refresh }),
    });
    if (!res.ok) throw new Error("refresh refused");
    const { data } = (await res.json()) as Envelope<{
      access_token: string;
      access_expires_at: number;
      refresh_token: string;
      address: string;
    }>;
    tokenStore.set({
      access: data.access_token,
      accessExpiresAt: data.access_expires_at,
      refresh: data.refresh_token,
      address: data.address,
    });
    return true;
  } catch {
    tokenStore.set(null);
    return false;
  }
}

async function send<T>(method: string, path: string, opts: Opts, retried = false): Promise<Envelope<T>> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (opts.payload !== undefined) headers["content-type"] = "application/json";
  if (opts.idempotencyKey) headers["idempotency-key"] = opts.idempotencyKey;
  const t = tokenStore.get();
  if (opts.auth && t) headers.authorization = `Bearer ${t.access}`;

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  opts.signal?.addEventListener("abort", () => ctl.abort(), { once: true });
  let res: Response;
  try {
    res = await fetch(url(path, opts.params), {
      method,
      headers,
      signal: ctl.signal,
      redirect: "error",
      ...(opts.payload !== undefined ? { body: JSON.stringify(opts.payload) } : {}),
    });
  } catch {
    throw new ApiError(
      0,
      ctl.signal.aborted && !opts.signal?.aborted ? "TIMEOUT" : "NETWORK",
      ctl.signal.aborted && !opts.signal?.aborted
        ? "The request timed out."
        : "Could not reach the SAMA API.",
    );
  } finally {
    clearTimeout(timer);
  }

  const body: unknown = await res.json().catch(() => undefined);
  if (res.status === 401 && opts.auth && !retried && (await refreshTokens()))
    return send<T>(method, path, opts, true);
  if (!res.ok) {
    const e = (body as ErrorBody | undefined)?.error;
    throw new ApiError(
      res.status,
      e?.code ?? "BAD_RESPONSE",
      e?.message ?? `Unexpected ${res.status} from the API.`,
      e?.details,
      e?.request_id,
      e?.retry_after_ms,
    );
  }
  if (!body || typeof body !== "object" || !("data" in body))
    throw new ApiError(res.status, "BAD_RESPONSE", "The API answered with an unexpected shape.");
  return body as Envelope<T>;
}

/** The four verbs every module uses. They resolve to `{ data, meta }`; failures throw `ApiError`. */
export const onGet = <T>(path: string, opts: Opts = {}) => send<T>("GET", path, opts);
export const onPost = <T>(path: string, opts: Opts = {}) => send<T>("POST", path, opts);
export const onPut = <T>(path: string, opts: Opts = {}) => send<T>("PUT", path, opts);
export const onDelete = <T>(path: string, opts: Opts = {}) => send<T>("DELETE", path, opts);
