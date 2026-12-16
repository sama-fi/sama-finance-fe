import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icon } from "@/components/icons/icon";
import { TokenStack } from "@/components/token/token-logo";
import { cx } from "@/utils/cx";

/** Two columns: market info on the left, the order pane on the right. Under 1100px they stack, pane first. */
export function TradeGrid({
  solo,
  news,
  children,
}: {
  solo?: boolean;
  news?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cx("relative mx-auto pt-2", solo && news ? "min-[1440px]:max-w-none" : "max-w-300")}>
      <div
        className={cx(
          "grid items-start gap-6",
          solo
            ? "grid-cols-[minmax(0,480px)] justify-center pt-[clamp(24px,7vh,72px)] narrow:grid-cols-[minmax(0,1fr)]"
            : "grid-cols-[minmax(0,1fr)_480px] narrow:grid-cols-[minmax(0,1fr)]",
        )}
      >
        {children}
      </div>
      {solo && news && (
        <aside
          data-trade-news=""
          className="mx-auto mt-5 w-full max-w-130 min-[1440px]:absolute min-[1440px]:top-[clamp(24px,7vh,72px)] min-[1440px]:right-0 min-[1440px]:m-0 min-[1440px]:mt-2 min-[1440px]:w-[min(280px,calc(50%-264px))]"
        >
          {news}
        </aside>
      )}
    </div>
  );
}

export const InfoColumn = ({ className, ...rest }: ComponentProps<"section">) => (
  <section className={cx("min-w-0", className)} {...rest} />
);
export const OrderPane = ({ className, ...rest }: ComponentProps<"section">) => (
  <section
    className={cx("narrow:order-first narrow:mx-auto narrow:w-full narrow:max-w-130", className)}
    {...rest}
  />
);

/** Logos, a title with a badge, one line of explanation and an optional action on the right. */
export function TitleRow({
  symbols,
  title,
  badge,
  children,
  action,
}: {
  symbols: string[];
  title: ReactNode;
  badge?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-center gap-3 phone:flex-wrap">
      <TokenStack symbols={symbols} />
      <div className="min-w-0 flex-1 phone:order-last phone:basis-full">
        <h1 className="flex flex-wrap items-center gap-2 text-[19px] leading-[1.3] font-semibold">
          <span>{title}</span>
          {badge}
        </h1>
        {children && <p className="mt-0.5 text-[13px] text-t2">{children}</p>}
      </div>
      {action && <div className="phone:ml-auto">{action}</div>}
    </div>
  );
}

const pill =
  "inline-flex h-8.5 shrink-0 items-center gap-1 rounded-full bg-s2 pr-2.5 pl-3.5 text-[13px] font-medium whitespace-nowrap text-t1 transition hover:bg-[color-mix(in_srgb,var(--s2)_85%,var(--t1))]";

export function PillLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link className={pill} href={href}>
      {children}
      <Icon name="chev-right" size={14} className="text-t2" />
    </Link>
  );
}

export function PillButton({ children, ...rest }: ComponentProps<"button">) {
  return (
    <button type="button" className={pill} {...rest}>
      {children}
      <Icon name="chev-right" size={14} className="text-t2" />
    </button>
  );
}
