"use client";

import Link from "next/link";
import { Icon } from "@/components/icons/icon";
import { useSecond } from "@/lib/hooks/use-countdown";
import { shortAddress } from "@/lib/format";
import { cx } from "@/utils/cx";
import { KIND_ICON } from "../constants/explorer";
import type { Tx } from "../types/explorer";
import { useSession } from "@/components/wallet/session-context";
import { ago } from "../utils/format";

/** "12s ago", counting up once a second. */
export function Ago({ ts }: { ts: number }) {
  const now = useSecond() * 1000;
  return <span suppressHydrationWarning>{ago(ts, now)}</span>;
}

const KIND_TONE = {
  circle: "bg-matchsoft text-match",
  ring: "bg-[color-mix(in_srgb,var(--pos)_14%,transparent)] text-pos",
  jupiter: "bg-s2 text-t2",
  failed: "bg-[color-mix(in_srgb,var(--neg)_14%,transparent)] text-neg",
} as const;

/** Round icon for the kind of transaction. */
export function KindIcon({ tx, size = 32 }: { tx: Pick<Tx, "kind" | "failed">; size?: number }) {
  return (
    <span
      className={cx(
        "grid shrink-0 place-items-center rounded-full",
        KIND_TONE[tx.failed ? "failed" : tx.kind],
      )}
      style={{ width: size, height: size }}
    >
      <Icon name={tx.failed ? "alert" : KIND_ICON[tx.kind]} size={16} />
    </span>
  );
}

/** Failed, in a round or settled. */
export function StatusBadge({ tx }: { tx: Pick<Tx, "failed" | "round"> }) {
  if (tx.failed)
    return (
      <span className="rounded-full bg-[color-mix(in_srgb,var(--neg)_14%,transparent)] px-2.5 py-0.5 text-xs font-medium text-neg">
        Failed
      </span>
    );
  if (tx.round == null)
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-matchsoft px-2.5 py-0.5 text-xs font-medium text-match">
        <i className="size-1.5 animate-pulse rounded-full bg-match" />
        In round
      </span>
    );
  return (
    <span className="rounded-full bg-[color-mix(in_srgb,var(--pos)_13%,transparent)] px-2.5 py-0.5 text-xs font-medium text-pos">
      Settled
    </span>
  );
}

/** A wallet as a link, short, with a tag when it is yours. */
export function WalletLink({ address, bot }: { address: string; bot?: boolean }) {
  const { address: me } = useSession();
  return (
    <span className="inline-flex items-center gap-2">
      <Link
        href={`/explorer/address/${address}`}
        className="font-mono text-[13px] hover:text-act hover:underline"
      >
        {shortAddress(address, 6, 6)}
      </Link>
      {me === address && (
        <span className="rounded-full bg-acsoft px-2 py-0.5 text-xs font-medium text-act">You</span>
      )}
    </span>
  );
}
