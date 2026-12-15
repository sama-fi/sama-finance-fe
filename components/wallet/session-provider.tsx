"use client";

import dynamic from "next/dynamic";

/** The Privy SDK is large and browser-only, so it loads on the client after the shell has rendered. */
const PrivySession = dynamic(() => import("@/components/wallet/privy-session").then((m) => m.PrivySession), {
  ssr: false,
});

export function SessionProvider({ children }: { children: React.ReactNode }) {
  return <PrivySession>{children}</PrivySession>;
}
