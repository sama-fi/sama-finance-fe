"use client";

import { createContext, useContext } from "react";

/** What the rest of the app may know about the signed-in user. Wallet vendor details stay inside the provider. */
export type SessionState = {
  /** The auth SDK has finished loading. Until then show neither "connect" nor an address. */
  ready: boolean;
  /** Solana address (base58) of the active wallet, or null when signed out. */
  address: string | null;
  /** Display name of the wallet ("Phantom", "Privy"), when known. */
  walletName: string | null;
  signIn: () => void;
  signOut: () => void;
  /** Asks the wallet to sign and send a serialized transaction. Resolves to the base58 signature. */
  signInterest?: (message: Uint8Array) => Promise<Uint8Array>;
  signAndSend: (transaction: Uint8Array) => Promise<string>;
  /** The SAMA API session: `signed-in` once the wallet signed the challenge, `signing` while it is being asked. */
  apiStatus: "off" | "signing" | "signed-in" | "failed";
  /** Why sign-in is unavailable (for example a missing app id), if it is. */
  error: string | null;
};

export const SessionContext = createContext<SessionState | null>(null);

export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}
