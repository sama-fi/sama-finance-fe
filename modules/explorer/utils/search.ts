import { shortAddress } from "@/lib/format";
import type { Circle } from "@/modules/circles/types/circles";
import { tokenLabel } from "@/modules/swap/utils/quote";
import type { SearchHit } from "../types/explorer";
import type { SearchRaw } from "./api";

/** Rounds, signatures and wallets come from the indexer; tokens and Circles are matched here against what is already loaded. At most eight hits. */
export function buildHits(
  query: string,
  server: SearchRaw | undefined,
  assets: Array<{ symbol: string; name: string }>,
  circles: Circle[],
  me: string | null | undefined,
): SearchHit[] {
  const q = query.trim();
  if (!q) return [];
  const lq = q.toLowerCase();
  const hits: SearchHit[] = [];
  for (const r of server?.rounds ?? [])
    hits.push({
      type: "Round",
      title: `#${r.n.toLocaleString("en-US")}`,
      detail: "Round",
      href: `/explorer/round/${r.n}`,
    });
  for (const t of server?.txs ?? [])
    hits.push({
      type: "Transaction",
      title: shortAddress(t.sig, 8, 6),
      detail: "Settlement transaction",
      href: `/explorer/tx/${t.sig}-0`,
      mono: true,
    });
  const symbol = lq.replace(/x$/, "");
  assets
    .filter(
      (a) =>
        a.symbol.toLowerCase().replace(/x$/, "") === symbol ||
        (lq.length >= 2 && (a.symbol.toLowerCase().startsWith(symbol) || a.name.toLowerCase().includes(lq))),
    )
    .slice(0, 3)
    .forEach((a) =>
      hits.push({
        type: "Token",
        title: `${tokenLabel(a.symbol)} · ${a.name}`,
        detail: `All transactions with ${tokenLabel(a.symbol)}`,
        href: `/explorer/txs?token=${a.symbol}`,
        symbols: [a.symbol],
      }),
    );
  circles
    .filter(
      (c) =>
        `${c.a} ${c.b}`.toLowerCase().includes(lq) ||
        `${tokenLabel(c.a)} ${tokenLabel(c.b)}`.toLowerCase().includes(lq),
    )
    .slice(0, 3)
    .forEach((c) =>
      hits.push({
        type: "Circle",
        title: `${tokenLabel(c.a)} ↔ ${tokenLabel(c.b)}`,
        detail: "Circle",
        href: `/circles/${c.id}`,
        symbols: [c.a, c.b],
      }),
    );
  if (me && ["you", "your wallet", "me", "my wallet"].some((x) => x.startsWith(lq)))
    hits.push({
      type: "Wallet",
      title: "Your wallet",
      detail: shortAddress(me, 6, 6),
      href: `/explorer/address/${me}`,
    });
  for (const w of server?.wallets ?? [])
    hits.push({
      type: "Wallet",
      title: shortAddress(w.owner, 6, 6),
      detail: "Wallet",
      href: `/explorer/address/${w.owner}`,
      mono: true,
    });
  return hits.slice(0, 8);
}
