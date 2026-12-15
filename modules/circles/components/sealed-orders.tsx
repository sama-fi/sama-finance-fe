"use client";

import { useState } from "react";
import { TokenLogo } from "@/components/token/token-logo";
import { Card } from "@/components/ui/card";
import { mmss, useSecond } from "@/lib/hooks/use-countdown";
import { tokenLabel } from "@/modules/swap/utils/quote";
import type { SealedOrder } from "../types/circles";

const ROUND_SECONDS = 300;

/** How long an order has waited, counting up once a second. A round holds orders for at most five minutes. */
function Waiting({ seconds }: { seconds: number }) {
  const now = useSecond();
  const [start] = useState(now);
  return <>{mmss((seconds + (now - start)) % ROUND_SECONDS)}</>;
}

function Side({ token, other, orders }: { token: string; other: string; orders: SealedOrder[] }) {
  return (
    <div className="min-w-0 rounded-2xl bg-field p-3">
      <div className="mb-2 flex items-center gap-2 text-[13px] font-medium text-t2">
        <TokenLogo symbol={token} size={22} />
        Selling {tokenLabel(token)} for {tokenLabel(other)}
      </div>
      {orders.map((o) => (
        <div
          key={o.wallet}
          className="flex items-center justify-between gap-3 border-t border-bd py-2 text-sm first:border-0"
        >
          <span className="flex flex-col leading-tight">
            <b className="font-mono text-[13px] font-semibold">{o.wallet}</b>
            <small className="text-xs text-t3">
              waiting{" "}
              <span className="tabular-nums">
                <Waiting seconds={o.seconds} />
              </span>
            </small>
          </span>
          <span className="flex flex-col items-end leading-tight">
            <b className="font-semibold">Sealed</b>
            <small className="text-xs text-t3">until the round closes</small>
          </span>
        </div>
      ))}
    </div>
  );
}

/** Orders waiting in the current round. Amounts stay hidden until the round closes. */
export function SealedOrders({
  a,
  b,
  orders,
}: {
  a: string;
  b: string;
  orders: { a: SealedOrder[]; b: SealedOrder[] };
}) {
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <i className="size-2 animate-pulse rounded-full bg-pos" />
          Sealed orders in this round
        </h2>
        <span className="text-xs font-medium text-pos">Live</span>
      </div>
      <div className="grid grid-cols-2 gap-3 max-[760px]:grid-cols-1">
        <Side token={a} other={b} orders={orders.a} />
        <Side token={b} other={a} orders={orders.b} />
      </div>
    </Card>
  );
}
