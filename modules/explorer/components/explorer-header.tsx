import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons/icon";
import { Card } from "@/components/ui/card";

/** Breadcrumb back to the Explorer, a title with an optional line under it, and something on the right. */
export function ExplorerHeader({
  crumb,
  title,
  sub,
  right,
}: {
  crumb?: string;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1 text-[13px] font-medium text-t2">
        <Link href="/explorer" className="hover:text-t1">
          Explorer
        </Link>
        {crumb && (
          <>
            <Icon name="chev-right" size={14} />
            <span className="text-t1">{crumb}</span>
          </>
        )}
      </nav>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight">{title}</h1>
          {sub && <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-t2">{sub}</div>}
        </div>
        {right}
      </div>
    </>
  );
}

/** A row of four figures under a header. */
export function StatStrip({ items }: { items: Array<[label: string, value: ReactNode]> }) {
  return (
    <Card className="mb-4 grid grid-cols-4 gap-4 max-[760px]:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="flex flex-col gap-1">
          <small className="text-xs text-t3">{label}</small>
          <b className="text-xl font-semibold tabular-nums">{value}</b>
        </div>
      ))}
    </Card>
  );
}

export const LiveDot = () => (
  <span className="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--pos)_13%,transparent)] px-2.5 py-1 text-xs font-medium text-pos">
    <i className="size-1.5 animate-pulse rounded-full bg-pos" />
    Live
  </span>
);
