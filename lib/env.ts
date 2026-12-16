/**
 * Public configuration, read once. Each NEXT_PUBLIC_* variable is referenced as a literal so Next inlines it into
 * the browser bundle. See .env.example for what each one means.
 */
/**
 * Only the two real values are accepted. A missing or mistyped `NEXT_PUBLIC_CLUSTER` falls back to devnet, never to mainnet, so a deploy
 * that forgets the variable cannot start routing leftovers through Jupiter or reading mainnet while the assets are devnet.
 */
const cluster: "mainnet-beta" | "devnet" =
  process.env.NEXT_PUBLIC_CLUSTER === "mainnet-beta" ? "mainnet-beta" : "devnet";
if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_CLUSTER !== cluster)
  console.warn(
    `[SAMA] NEXT_PUBLIC_CLUSTER is "${process.env.NEXT_PUBLIC_CLUSTER ?? ""}", using devnet. Set it to "devnet" or "mainnet-beta".`,
  );

export const env = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "",
  rpcUrl:
    process.env.NEXT_PUBLIC_RPC_URL ??
    (cluster === "devnet" ? "https://api.devnet.solana.com" : "https://api.mainnet-beta.solana.com"),
  cluster,
  privyAppId: process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? "",
  privyClientId: process.env.NEXT_PUBLIC_PRIVY_CLIENT_ID || undefined,
  /** Cloudflare Turnstile site key (public by design). Empty hides the widget; the faucet then only works if the server skips the check. */
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "",
} as const;

/** WebSocket endpoint derived from the HTTP RPC URL. */
/** SAMA's RPC proxy has a WebSocket twin at /v1/bot/ws (nginx forwards it to the Devnet WebSocket). `NEXT_PUBLIC_RPC_WS_URL` overrides it. */
export const rpcWsUrl = (): string =>
  process.env.NEXT_PUBLIC_RPC_WS_URL ||
  (env.rpcUrl.includes("/v1/bot/rpc")
    ? env.rpcUrl.replace(/^http/, "ws").replace(/\/rpc\/?$/, "/ws")
    : env.rpcUrl.replace(/^http/, "ws"));
