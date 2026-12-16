/** Wire shapes shared by every module. They mirror `sama-api` (API-CONTRACT-SAMA.md): money and atoms are decimal strings. */

export type Meta = {
  request_id?: string;
  source?: string;
  as_of?: number;
  age_ms?: number;
  attribution?: unknown;
  [k: string]: unknown;
};

export type Envelope<T> = { data: T; meta: Meta };

export type ErrorBody = {
  error: { code: string; message: string; details?: unknown; request_id?: string; retry_after_ms?: number };
};

export type AssetKind = "stock" | "cash";

export type ApiAsset = {
  symbol: string;
  label: string;
  name: string;
  kind: AssetKind;
  issuer: string;
  mint: string;
  decimals: number;
  token_program: "token" | "token-2022";
  logo_url: string | null;
  price: string;
  change_24h_pct: number;
  volume_24h_usd: string;
  matched_24h_usd: string;
  tradable: boolean;
  exclusion: { reason: string; detail: string } | null;
};

export type AuthChallenge = { nonce: string; message: string; issued_at: number; expires_at: number };
export type AuthSession = {
  access_token: string;
  access_expires_at: number;
  refresh_token: string;
  refresh_expires_at: number;
  address: string;
};
