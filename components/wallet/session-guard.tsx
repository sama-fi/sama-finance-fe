"use client";

import { useEffect, useState, type ReactNode } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { SkeletonPage } from "@/components/ui/skeleton";
import { useSession } from "@/components/wallet/session-context";

/**
 * Page guard for screens that belong to a wallet. While the sign-in SDK loads it shows a skeleton; with no wallet
 * connected it asks to connect instead of rendering a half-empty screen; otherwise it renders the page.
 */
export function SessionGuard({
  children,
  title = "Connect a wallet",
  note = "Connect a wallet to use this screen.",
}: {
  children: ReactNode;
  title?: string;
  note?: string;
}) {
  const { ready, address, signIn, error } = useSession();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => setSlow(true), 10_000);
    return () => clearTimeout(t);
  }, [ready]);

  if (!ready) {
    return (
      <>
        <SkeletonPage rows={4} />
        {slow && (
          <p className="mx-auto mt-4 max-w-250 text-center text-[13px] text-t3">
            Sign-in is taking longer than usual. Check your connection and reload; if it keeps happening, this
            site may not be allowed for the login provider yet.
          </p>
        )}
      </>
    );
  }
  if (!address) {
    return (
      <Card className="mx-auto my-10 max-w-130">
        <EmptyState
          icon="wallet"
          title={title}
          action={
            <button type="button" onClick={signIn} className={buttonClass({ variant: "primary" })}>
              Connect wallet
            </button>
          }
        >
          {error ?? note}
        </EmptyState>
      </Card>
    );
  }
  return <>{children}</>;
}
