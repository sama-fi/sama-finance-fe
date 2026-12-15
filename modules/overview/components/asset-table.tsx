"use client";

import Link from "next/link";
import { Icon } from "@/components/icons/icon";
import { TokenLogo } from "@/components/token/token-logo";
import { money, nf } from "@/lib/format";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { useMasked } from "@/modules/settings/utils/settings";
import { cx } from "@/utils/cx";

export type AssetLine = { symbol: string; amount: number; value: number; price: number; target: number };

const COLS =
  "grid grid-cols-[minmax(0,1.6fr)_1fr_1fr_1fr_96px] items-center gap-3 max-[760px]:grid-cols-[minmax(0,1fr)_1fr_88px]";
const HIDE = "max-[760px]:hidden";

/** Holdings with value and share, next to the target share. Each row opens the stock, or Swap for USDC. */
export function AssetTable({ lines, total }: { lines: AssetLine[]; total: number }) {
  const mask = useMasked();
  const { bySymbol } = useAssets();
  return (
    <section>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            Your assets <span className="font-medium text-t2">· {mask(money(total))}</span>
          </h2>
          <small className="mt-0.5 block text-[13px] text-t2">{lines.length} assets on Solana</small>
        </div>
        <span className="text-[13px] text-t2">Now → target</span>
      </div>
      <div role="table" aria-label="Your assets" className="mt-3">
        <div
          role="row"
          className={cx(COLS, "mb-1 rounded-xl bg-s1 px-4 py-2.5 text-[13px] text-t2 phone:hidden")}
        >
          <span role="columnheader">Asset</span>
          <span role="columnheader" className={cx("text-right", HIDE)}>
            Price
          </span>
          <span role="columnheader" className={cx("text-right", HIDE)}>
            Balance
          </span>
          <span role="columnheader" className="text-right">
            Value
          </span>
          <span role="columnheader" className="text-right">
            Share
          </span>
        </div>
        {lines.map((l) => {
          const cur = Math.round((l.value / total) * 100);
          return (
            <Link
              key={l.symbol}
              role="row"
              href={l.symbol === "USDC" ? "/swap" : `/markets/${l.symbol}`}
              className={cx(
                COLS,
                "rounded-xl px-4 py-3 text-sm tabular-nums transition hover:bg-hov phone:mb-2 phone:rounded-2xl phone:bg-s1",
              )}
            >
              <span role="cell" className="flex items-center gap-3">
                <TokenLogo symbol={l.symbol} size={32} />
                <span className="flex flex-col leading-tight">
                  <b className="font-semibold">{tokenLabel(l.symbol)}</b>
                  <small className="text-[13px] text-t2">{bySymbol[l.symbol]?.name}</small>
                </span>
              </span>
              <span role="cell" className={cx("text-right", HIDE)}>
                {money(l.price)}
              </span>
              <span role="cell" className={cx("text-right", HIDE)}>
                {mask(nf(l.amount, l.amount < 1 ? 4 : 2))}
              </span>
              <span role="cell" className="text-right font-medium">
                {mask(money(l.value))}
              </span>
              <span role="cell" className="flex items-center justify-end gap-1 text-t2">
                {cur}%
                <Icon name="chev-right" size={12} />
                <b className={cx("font-semibold", cur === l.target ? "text-t2" : "text-warn")}>{l.target}%</b>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
