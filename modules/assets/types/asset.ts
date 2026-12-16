import type { Asset } from "@/modules/swap/types/swap";
import type { ApiAsset } from "@/types/api";

/** An API asset as the screens use it, plus what the API says about it and what it does not know. */
export type LiveAsset = Asset & {
  decimals: number;
  tokenProgram: ApiAsset["token_program"];
  label: string;
  mint: string;
  issuer: string;
  kind: ApiAsset["kind"];
  tradable: boolean;
  exclusion: string | null;
};

const num = (s: string): number => {
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
};

/** Volumes are zero until the indexer exists, so they render as such rather than as an invented figure. */
export const toLiveAsset = (a: ApiAsset): LiveAsset => ({
  symbol: a.symbol,
  label: a.label,
  name: a.name,
  mint: a.mint,
  decimals: a.decimals,
  tokenProgram: a.token_program,
  issuer: a.issuer,
  kind: a.kind,
  price: num(a.price),
  change24h: a.change_24h_pct,
  volume24h: num(a.volume_24h_usd),
  matched24h: num(a.matched_24h_usd),
  tradable: a.tradable,
  exclusion: a.exclusion?.reason ?? null,
});
