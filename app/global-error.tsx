"use client";

import "./globals.css";
import { useEffect } from "react";
import { Scene } from "@/components/state/scene";

/** Last resort: the root layout itself failed, so there are no providers and no shell. Plain markup with the same animation. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[SAMA fatal error]", error);
  }, [error]);
  return (
    <html lang="en">
      <body>
        <main
          role="alert"
          style={{
            minHeight: "100dvh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            textAlign: "center",
            background: "var(--bg)",
            color: "var(--t1)",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          <Scene kind="rebalance" className="mb-4 flex w-full justify-center" />
          <h1 style={{ fontSize: 26, fontWeight: 600, margin: 0 }}>Something went out of balance</h1>
          <p style={{ marginTop: 8, color: "var(--t2)", maxWidth: 420 }}>
            SAMA could not start. Nothing was traded and your funds are untouched. Try again.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 24,
              height: 44,
              padding: "0 22px",
              borderRadius: 22,
              border: 0,
              background: "var(--ac)",
              color: "var(--acink, #fff)",
              fontWeight: 600,
              fontSize: 15,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
          {error.digest && (
            <p style={{ marginTop: 20, fontSize: 12, color: "var(--t3)" }}>Reference {error.digest}</p>
          )}
        </main>
      </body>
    </html>
  );
}
