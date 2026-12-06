/**
 * Public configuration, read once. Each NEXT_PUBLIC_* variable is referenced as a literal so Next inlines it into
 * the browser bundle. See .env.example for what each one means.
 */
export const env = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "",
  rpcUrl: process.env.NEXT_PUBLIC_RPC_URL ?? "https://api.mainnet-beta.solana.com",
  cluster: (process.env.NEXT_PUBLIC_CLUSTER ?? "mainnet-beta") as "mainnet-beta" | "devnet",
  privyAppId: process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? "",
  privyClientId: process.env.NEXT_PUBLIC_PRIVY_CLIENT_ID || undefined,
} as const;

/** WebSocket endpoint derived from the HTTP RPC URL. */
export const rpcWsUrl = (): string => env.rpcUrl.replace(/^http/, "ws");
