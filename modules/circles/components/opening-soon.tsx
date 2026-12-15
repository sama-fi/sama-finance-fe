"use client";

import { Icon } from "@/components/icons/icon";
import { TokenStack } from "@/components/token/token-logo";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { CardHeading, ListRow, ViewAll } from "@/components/ui/list-row";
import { mmss, useCountdown } from "@/lib/hooks/use-countdown";
import type { OpeningCircle } from "@/modules/market/constants/pairs";
import { tokenLabel } from "@/modules/swap/utils/quote";

/** Time until a Circle opens, in an accent pill. */
function CountdownPill({ seconds }: { seconds: number }) {
  const left = useCountdown(seconds);
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-acsoft py-1 pr-2.5 pl-2 text-xs leading-none font-semibold whitespace-nowrap text-act tabular-nums">
      <Icon name="clock" size={14} />
      {mmss(left)}
    </span>
  );
}

/** Circles that open soon, each with a live countdown. */
export function OpeningSoon({ circles, loading }: { circles: OpeningCircle[]; loading?: boolean }) {
  if (loading)
    return (
      <Card className="px-4 pt-4 pb-3" aria-hidden>
        <Skeleton className="mb-3 h-5 w-32" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 py-2.5">
            <Skeleton className="h-7 w-13 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        ))}
      </Card>
    );
  return (
    <Card className="px-4 pt-4 pb-2.5">
      <CardHeading title="Opening soon" right={`${circles.length} Circles`} />
      {circles.map((c) => {
        const names = c.symbols.map(tokenLabel);
        return (
          <ListRow
            key={c.id}
            href="/circles"
            lead={
              <span className="w-13 shrink-0">
                <TokenStack
                  symbols={c.symbols}
                  size={c.symbols.length > 2 ? 22 : 26}
                  overlap={c.symbols.length > 2 ? "-ml-1.75" : "-ml-2"}
                  ring="ring-s1"
                />
              </span>
            }
            title={c.ring ? "3-stock ring Circle" : names.join(" ↔ ")}
            detail={
              c.waiting > 0
                ? `${c.ring ? `${names.join(" → ")} · ` : ""}${c.waiting} ${c.ring ? "waiting" : "people waiting"}`
                : "Next to open · no orders yet"
            }
            trail={<CountdownPill seconds={c.secondsLeft} />}
          />
        );
      })}
      <ViewAll href="/circles">View all Circles</ViewAll>
    </Card>
  );
}
