"use client";

import { PrivyProvider, usePrivy } from "@privy-io/react-auth";
import {
  toSolanaWalletConnectors,
  useSignAndSendTransaction,
  useSignMessage,
  useWallets,
} from "@privy-io/react-auth/solana";
import { useQueryClient } from "@tanstack/react-query";
import { createSolanaRpc, createSolanaRpcSubscriptions } from "@solana/kit";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { env, rpcWsUrl } from "@/lib/env";
import { SOLANA_CHAIN, toBase58 } from "@/lib/solana";
import { useTheme } from "@/components/shell/theme-provider";
import { SessionContext, type SessionState } from "@/components/wallet/session-context";
import { signInWithWallet, signOutApi } from "@/modules/auth/utils/siws";
import { tokenStore } from "@/services/token-store";

const solanaConnectors = toSolanaWalletConnectors();
const rpcs = {
  "solana:mainnet": {
    rpc: createSolanaRpc(env.cluster === "devnet" ? "https://api.mainnet-beta.solana.com" : env.rpcUrl),
    rpcSubscriptions: createSolanaRpcSubscriptions(
      env.cluster === "devnet" ? "wss://api.mainnet-beta.solana.com" : rpcWsUrl(),
    ),
  },
  "solana:devnet": {
    rpc: createSolanaRpc(env.cluster === "devnet" ? env.rpcUrl : "https://api.devnet.solana.com"),
    rpcSubscriptions: createSolanaRpcSubscriptions(
      env.cluster === "devnet" ? rpcWsUrl() : "wss://api.devnet.solana.com",
    ),
  },
} as const;

/**
 * Sign-in through Privy, Solana only: email users get an embedded Solana wallet, others connect Phantom, Solflare
 * or Backpack. Loaded lazily (see session-provider.tsx) so the Privy SDK stays out of routes that need no session.
 */
export function PrivySession({ children }: { children: React.ReactNode }) {
  const { dark } = useTheme();

  if (!env.privyAppId) return <FallbackSession>{children}</FallbackSession>;

  return (
    <PrivyProvider
      appId={env.privyAppId}
      clientId={env.privyClientId}
      config={{
        appearance: {
          theme: dark ? "dark" : "light",
          accentColor: "#ff7a4a",
          walletChainType: "solana-only",
          logo: "/sama-brand-logo-ORI.svg",
        },
        loginMethods: ["email", "wallet"],
        embeddedWallets: { showWalletUIs: false, solana: { createOnLogin: "users-without-wallets" } },
        externalWallets: { solana: { connectors: solanaConnectors } },
        solana: { rpcs },
      }}
    >
      <Bridge>{children}</Bridge>
    </PrivyProvider>
  );
}

function Bridge({ children }: { children: React.ReactNode }) {
  const { ready, authenticated, login, logout } = usePrivy();
  const { ready: walletsReady, wallets } = useWallets();
  const { signAndSendTransaction } = useSignAndSendTransaction();
  const { signMessage } = useSignMessage();
  const queryClient = useQueryClient();
  const apiTokens = useSyncExternalStore(
    tokenStore.subscribe,
    () => tokenStore.get(),
    () => null,
  );
  const [signing, setSigning] = useState(false);
  const [failed, setFailed] = useState(false);
  const attempted = useRef<string | null>(null);

  const wallet = authenticated ? (wallets[0] ?? null) : null;
  const address = wallet?.address ?? null;

  // One signature per wallet per page load opens the API session (Sign-In With Solana). Declining it leaves the
  // wallet connected but the account-bound screens unavailable; it is not retried until the address changes.
  useEffect(() => {
    if (!env.apiUrl || !wallet || !address) return;
    if (apiTokens?.address === address || attempted.current === address) return;
    attempted.current = address;
    setSigning(true);
    setFailed(false);
    signInWithWallet(address, async (bytes) => (await signMessage({ message: bytes, wallet })).signature)
      .then(() => queryClient.invalidateQueries())
      .catch(() => setFailed(true))
      .finally(() => setSigning(false));
  }, [wallet, address, apiTokens, signMessage, queryClient]);

  useEffect(() => {
    if (!address && apiTokens) {
      void signOutApi();
      attempted.current = null;
    }
  }, [address, apiTokens]);

  const apiStatus: SessionState["apiStatus"] = !env.apiUrl
    ? "off"
    : signing
      ? "signing"
      : apiTokens && apiTokens.address === address
        ? "signed-in"
        : failed
          ? "failed"
          : "off";

  const value = useMemo<SessionState>(
    () => ({
      ready: ready && walletsReady,
      address,
      walletName: wallet?.standardWallet.name ?? null,
      signIn: () => login(),
      signOut: () => void logout(),
      signInterest: wallet
        ? async (message) => (await signMessage({ message, wallet })).signature
        : undefined,
      signAndSend: async (transaction) => {
        if (!wallet) throw new Error("Connect your wallet first.");
        const { signature } = await signAndSendTransaction({
          transaction,
          wallet,
          chain: SOLANA_CHAIN,
          options: { uiOptions: { showWalletUIs: false } },
        });
        return toBase58(signature);
      },
      apiStatus,
      error: null,
    }),
    [ready, walletsReady, address, wallet, login, logout, signMessage, signAndSendTransaction, apiStatus],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

/** Used when no Privy app id is configured: there is no wallet to offer, so sign-in reports why. */
function FallbackSession({ children }: { children: React.ReactNode }) {
  const value = useMemo<SessionState>(
    () => ({
      ready: true,
      address: null,
      walletName: null,
      signIn: () => undefined,
      signOut: () => undefined,
      signAndSend: async () => {
        throw new Error("Signing is unavailable without a Privy app id (NEXT_PUBLIC_PRIVY_APP_ID).");
      },
      apiStatus: "off",
      error: "Sign-in is not configured.",
    }),
    [],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
