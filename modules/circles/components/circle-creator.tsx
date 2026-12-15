"use client";

import Link from "next/link";
import { useSession } from "@/components/wallet/session-context";
import { money, shortAddress } from "@/lib/format";
import { txUrl } from "@/lib/solana";
import type { IdxCreator } from "@/modules/indexer/types/indexer";

/** Who made this Circle: the wallet that paid the creation fee, with the date and the payment. Circles that opened by themselves say so. */
export function CircleCreator({ creator }: { creator?: IdxCreator | null }) {
  const { address } = useSession();
  if (!creator) {
    return (
      <p className="mt-2 text-[13px] text-t3">
        Opened by SAMA when the first swap between these tokens matched.
      </p>
    );
  }
  const mine = !!address && address === creator.address;
  return (
    <div className="mt-3 inline-flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border border-cardbd bg-s1 px-3.5 py-2 text-[13px]">
      <span className="text-t3">Created by</span>
      <Link
        href={`/explorer/address/${creator.address}`}
        className="font-mono font-medium hover:text-ac hover:underline"
      >
        {shortAddress(creator.address, 4, 4)}
      </Link>
      {mine && (
        <span className="rounded-full bg-[color-mix(in_srgb,var(--ac)_16%,transparent)] px-2 py-0.5 text-xs font-semibold text-ac">
          You
        </span>
      )}
      <span className="text-t3">·</span>
      <span className="text-t2">
        {new Date(creator.at).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })}
      </span>
      <span className="text-t3">·</span>
      <a
        href={txUrl(creator.fee_sig)}
        target="_blank"
        rel="noreferrer"
        className="text-t2 hover:text-t1 hover:underline"
      >
        {money(creator.fee_usd)} fee paid
      </a>
    </div>
  );
}
