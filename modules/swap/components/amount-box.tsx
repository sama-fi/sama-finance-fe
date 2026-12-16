import type { ReactNode } from "react";
import { Icon } from "@/components/icons/icon";
import { TokenLogo } from "@/components/token/token-logo";
import { tokenAmountPrecise } from "@/lib/format";
import { useMasked } from "@/modules/settings/utils/settings";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { cx } from "@/utils/cx";

type Props = {
  title: string;
  symbol: string;
  balance: number;
  value: string;
  onChange: (value: string) => void;
  onPickToken: () => void;
  /** Shows "Max" and calls this when clicked (sell side only). */
  onMax?: () => void;
  /** Dollar line under the field. */
  hint?: string;
  invalid?: boolean;
  receive?: boolean;
  inputLabel: string;
  /** Rendered first inside the box: the flip button on the receive side. */
  children?: ReactNode;
};

/** Keeps digits and a single decimal point, the only characters an amount may hold. */
export function sanitizeAmount(raw: string): string {
  const cleaned = raw.replace(/,/g, ".").replace(/[^\d.]/g, "");
  const dot = cleaned.indexOf(".");
  return dot < 0 ? cleaned : `${cleaned.slice(0, dot + 1)}${cleaned.slice(dot + 1).replace(/\./g, "")}`;
}

/** One side of the swap: title and balance, amount field, token button, dollar hint. */
export function AmountBox({
  title,
  symbol,
  balance,
  value,
  onChange,
  onPickToken,
  onMax,
  hint,
  invalid,
  receive,
  inputLabel,
  children,
}: Props) {
  const mask = useMasked();
  return (
    <div
      className={cx(
        "relative rounded-[20px] border border-cardbd bg-s1 px-5 py-4.5 transition-colors focus-within:border-bd",
        receive && "mt-2",
      )}
    >
      {children}
      <div className="flex justify-between gap-2.5 text-sm text-t2">
        <span>{title}</span>
        <span className="flex gap-2">
          <span>Balance {mask(tokenAmountPrecise(balance, symbol))}</span>
          {onMax && (
            <button type="button" className="font-medium text-t1 hover:text-act" onClick={onMax}>
              Max
            </button>
          )}
        </span>
      </div>
      <div className="mt-2.5 mb-1.5 flex items-center gap-3">
        <input
          className={cx(
            "w-full flex-1 bg-transparent p-0 text-[40px] leading-[1.1] font-semibold tracking-[-.02em] tabular-nums outline-none placeholder:text-t3/55 phone:text-[34px] max-[600px]:text-[34px]",
            invalid ? "text-neg" : receive ? "text-t2" : "text-t1",
          )}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={value}
          onChange={(e) => onChange(sanitizeAmount(e.target.value))}
          aria-label={inputLabel}
        />
        <button
          type="button"
          className="flex h-11 shrink-0 items-center gap-2 rounded-[22px] bg-s2 pr-2.5 pl-1.5 text-[17px] font-semibold whitespace-nowrap text-t1 transition hover:bg-[color-mix(in_srgb,var(--s2)_85%,var(--t1))]"
          onClick={onPickToken}
          aria-label={`Choose token: ${tokenLabel(symbol)}`}
        >
          <TokenLogo symbol={symbol} size={30} />
          {tokenLabel(symbol)}
          <Icon name="chev-down" size={16} className="text-t2" />
        </button>
      </div>
      <div className="min-h-5 text-sm text-t2">{hint}</div>
    </div>
  );
}

/** The round button between the two boxes; it turns half a circle on hover. */
export function FlipButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Switch tokens"
      className="absolute -top-6 left-1/2 z-2 grid size-10.5 -translate-x-1/2 place-items-center rounded-xl border-4 border-bg bg-s2 text-t1 transition-transform duration-300 hover:rotate-180"
    >
      <Icon name="swap" size={18} />
    </button>
  );
}
