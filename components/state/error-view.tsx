"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Icon } from "@/components/icons/icon";
import { Button, buttonClass } from "@/components/ui/button";
import { StateScreen } from "@/components/state/state-screen";

/** What a person sees when a screen fails to render. The error itself goes to the console, never to the page. */
export function ErrorView({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[SAMA screen error]", error);
  }, [error]);
  return (
    <StateScreen
      kind="rebalance"
      title="Something went out of balance"
      note={error.digest ? `Reference ${error.digest}` : undefined}
      actions={
        <>
          <Button variant="primary" onClick={reset}>
            <Icon name="refresh" size={18} />
            Try again
          </Button>
          <Link className={buttonClass({})} href="/">
            Back to home
          </Link>
        </>
      }
    >
      This screen could not load. Nothing was traded and your funds are untouched. Try again, and if it keeps
      happening, go back to home.
    </StateScreen>
  );
}
