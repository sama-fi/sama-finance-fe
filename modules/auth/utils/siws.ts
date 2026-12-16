import { onPost } from "@/services/api";
import { tokenStore } from "@/services/token-store";
import type { AuthChallenge, AuthSession } from "@/types/api";

const toBase64 = (bytes: Uint8Array): string => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};

/**
 * Sign-In With Solana against the SAMA API: ask for a one-time challenge, have the wallet sign its exact text, and
 * trade the signature for a short access token and a rotating refresh token. `sign` is the wallet's signMessage.
 */
export async function signInWithWallet(
  address: string,
  sign: (message: Uint8Array) => Promise<Uint8Array>,
): Promise<void> {
  const challenge = (
    await onPost<AuthChallenge>("/auth/challenge", { payload: { address, domain: window.location.host } })
  ).data;
  const signature = await sign(new TextEncoder().encode(challenge.message));
  const s = (
    await onPost<AuthSession>("/auth/session", {
      payload: { address, message: challenge.message, signature: toBase64(signature) },
    })
  ).data;
  tokenStore.set({
    access: s.access_token,
    accessExpiresAt: s.access_expires_at,
    refresh: s.refresh_token,
    address: s.address,
  });
}

export async function signOutApi(): Promise<void> {
  const t = tokenStore.get();
  tokenStore.set(null);
  if (t) await onPost("/auth/logout", { payload: { refresh_token: t.refresh } }).catch(() => undefined);
}
