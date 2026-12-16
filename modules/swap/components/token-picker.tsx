"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/icons/icon";
import { TokenLogo } from "@/components/token/token-logo";
import { EmptyState } from "@/components/ui/empty-state";
import { TitledModal } from "@/components/ui/modal";
import { money, price, tokenAmount } from "@/lib/format";
import { tokenLabel } from "@/modules/swap/utils/quote";
import type { Asset } from "@/modules/swap/types/swap";
import { useDismiss } from "@/components/ui/modal";

type Props = {
  title: string;
  assets: Asset[];
  current: string;
  balance: (symbol: string) => number;
  onPick: (symbol: string) => void;
  onClose: () => void;
};

/** Search-and-pick list of tokens, held tokens first (by dollar value). */
export function TokenPicker({ title, assets, current, balance, onPick, onClose }: Props) {
  return (
    <TitledModal title={title} onClose={onClose}>
      <PickerBody assets={assets} current={current} balance={balance} onPick={onPick} />
    </TitledModal>
  );
}

function PickerBody({
  assets,
  current,
  balance,
  onPick,
}: Pick<Props, "assets" | "current" | "balance" | "onPick">) {
  const [query, setQuery] = useState("");
  const dismiss = useDismiss();
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets
      .filter(
        (a) =>
          !q ||
          a.symbol.toLowerCase().includes(q) ||
          tokenLabel(a.symbol).toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q),
      )
      .sort((a, b) => balance(b.symbol) * b.price - balance(a.symbol) * a.price);
  }, [assets, balance, query]);

  return (
    <>
      <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-transparent bg-field px-3 text-t3 transition-colors focus-within:border-bd">
        <Icon name="search" size={18} />
        <input
          autoFocus
          placeholder="Search name or ticker"
          autoComplete="off"
          aria-label="Search tokens"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-full flex-1 bg-transparent text-sm text-t1 outline-none placeholder:text-t3"
        />
      </label>
      <div className="-mx-2 mt-2.5 flex max-h-[52vh] flex-col overflow-auto">
        {list.length === 0 ? (
          <EmptyState icon="search" title={`No stocks match "${query}"`}>
            Try a ticker like NVDA or a name like Tesla.
          </EmptyState>
        ) : (
          list.map((a) => {
            const held = balance(a.symbol);
            return (
              <button
                key={a.symbol}
                type="button"
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-hov focus-visible:bg-hov active:scale-[.98] aria-[current=true]:bg-acsoft"
                aria-current={a.symbol === current ? "true" : undefined}
                onClick={() => {
                  onPick(a.symbol);
                  dismiss();
                }}
              >
                <TokenLogo symbol={a.symbol} size={36} />
                <span className="flex-1">
                  <b className="block">{tokenLabel(a.symbol)}</b>
                  <small className="text-[13px] text-t3">{a.name}</small>
                </span>
                <span className="text-right tabular-nums">
                  {held > 0 ? (
                    <>
                      <b className="block">{tokenAmount(held)}</b>
                      <small className="text-[13px] text-t3">{money(held * a.price)}</small>
                    </>
                  ) : (
                    <small className="text-[13px] text-t3">{price(a.price)}</small>
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>
    </>
  );
}
