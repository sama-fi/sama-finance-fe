<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/sama-fi/.github/HEAD/profile/logo-dark.svg">
  <img alt="SAMA" src="https://raw.githubusercontent.com/sama-fi/.github/HEAD/profile/logo-light.svg" width="280">
</picture>

### Don't swap alone.

**Swap tokenized stocks and rebalance your portfolio on Solana, matched wallet to wallet.**

[Website](https://samafi.xyz) &nbsp;·&nbsp; [App](https://app.samafi.xyz) &nbsp;·&nbsp; [Docs](https://docs.samafi.xyz) &nbsp;·&nbsp; [Demo video](#) <!-- [ISI: link YouTube atau Loom] -->

[![Solana](https://img.shields.io/badge/Solana-devnet-000000?logo=solana&logoColor=white)](https://explorer.solana.com/address/DS2jsGXHzJGdovHDCzMBjDeNY3UHBX9jA9icwxjiLTxm?cluster=devnet)
![Anchor](https://img.shields.io/badge/Anchor-Rust-363636?logo=rust&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![CoinGecko](https://img.shields.io/badge/Data-CoinGecko-8dc63f)

</div>

---
<img width="1600" height="900" alt="X Post — iPhone duo 16_9" src="https://github.com/user-attachments/assets/1918c6a1-c560-4b3c-8cf3-91496456820f" />

<img width="1448" height="959" alt="Group 1" src="https://github.com/user-attachments/assets/21174e1c-1541-4cb6-aa15-35a4cfa995e9" />

<img width="1600" height="900" alt="X Post — Rebalance in one tap" src="https://github.com/user-attachments/assets/6329ef13-c854-41eb-982f-66794c0dedfc" />
<img width="1600" height="900" alt="X Post — 0 00% price impact" src="https://github.com/user-attachments/assets/0e666bf3-2a7a-4234-beb7-8c994472a758" />

## What is SAMA?

A normal swap trades against a pool, and you pay the pool's spread and price impact. Often another wallet is making the opposite trade at the same moment, but the two of you never meet.

**SAMA matches those wallets with each other first**, at one shared CoinGecko reference price, and the Solana program moves the tokens directly between them. Only the part that finds no match is left for a pool.

*The name is Indonesian. "Sama" means "the same", and "bersama" means "together": two wallets that hold the same stocks but trade in opposite directions settle together.*

| | |
|---|---|
| **Live app** | [app.samafi.xyz](https://app.samafi.xyz) (Solana Devnet) |
| **Demo video (3 min)** | [ISI: link YouTube atau Loom] |
| **Docs** | [docs.samafi.xyz](https://docs.samafi.xyz) |
| **Program (Devnet)** | [`DS2jsGXHzJGdovHDCzMBjDeNY3UHBX9jA9icwxjiLTxm`](https://explorer.solana.com/address/DS2jsGXHzJGdovHDCzMBjDeNY3UHBX9jA9icwxjiLTxm?cluster=devnet) |
| **Track** | Long Tail hackathon: Trading & Financial Markets with CoinGecko data |

## Why it matters

Moving from one tokenized stock to another usually goes through a pool and a stablecoin. Each hop costs a pool fee, price impact and a network fee. A rebalance is a set of sells and buys, so you pay those costs several times over. Many tokenized-stock pools are thin, so price impact adds up quickly.

## How it works

1. **Sign in.** Use an email or social account, and SAMA creates an embedded Solana wallet for you. Or connect your own wallet, such as Phantom, Solflare or Backpack. SAMA never asks for your seed phrase or private key.
2. **Get test tokens.** Claim test USDC and stock tokens from the in-app **Faucet**. Keep a little Devnet SOL for network fees.
3. **Swap or rebalance.** Use **Swap** when you know what to sell and what to receive. Use **Rebalance** when you have a target mix: SAMA waits until a holding leaves its band, then proposes the orders that close the gap.
4. **Sign the order.** One transaction approves exactly the amount you sell and places the order in the current round, together with the minimum you accept. Your tokens stay in your wallet.
5. **Match and settle.** Rounds last about 30 seconds. When a round ends, SAMA looks for orders that fit together at one reference price, including rings of up to four wallets. Each ring settles in **one atomic transaction**.
6. **Finish the rest.** If only part of your order matched, the rest is a leftover. Place a new order in a later round, or use **Swap the rest** to finish it in one transaction you sign yourself.

**Example.** Rina sells TSLAx for NVDAx, Dimas sells NVDAx for GOOGLx, and Sari sells GOOGLx for TSLAx. No two of them fit, but together they close a ring. SAMA settles all three trades in one transaction, directly between their wallets, with no pool involved.

## What you can do

- **Markets.** Price, chart, market data and news for each tokenized stock.
- **Swap.** Exchange one token for another and see your minimum before you sign.
- **Rebalance.** Set a target mix. When a holding drifts out of its band (5 points or 20% of its target weight, whichever is wider), you get proposed orders and sign each one.
- **Smart advice.** Ask about prices, indicators and news in plain words. It explains and proposes, but it never signs or trades.
- **Circles.** A Circle groups the activity for one pair: 24-hour matched volume, fills, active wallets, recent matches, and how much matched fills saved compared with the pool. You can open a Circle for a pair nobody has started yet, for a one-time $1 fee.
- **Activity and Explorer.** Follow every order, round, ring and transfer on Solana.
- **Send and Receive.** Works on mobile, in light and dark mode.

## What's new since 1 December 2026

SAMA existed as a project before the hackathon. Everything below was built for Solana during the hackathon window (1 to 15 December 2026):

- The SAMA settlement program in Anchor, deployed on Solana Devnet.
- Round-based matching with rings of up to four wallets, each ring settled in one atomic transaction.
- Rebalance to a target mix, with a drift band and per-order signing.
- Circles with a measured "Saved" figure, compared against a Meteora quote taken before settlement.
- Explorer, Activity and the in-app Faucet.
- CoinGecko reference prices, price history, market data and news.

## How the numbers are made

This track asks whether the numbers are right and whether the risk is visible. Here is where each number comes from.

| Number | Source and rule |
|---|---|
| **Reference price** | CoinGecko `/simple/price`, refreshed every 30 seconds. A failed refresh keeps the previous snapshot and its timestamp, so a stale price shows as stale. |
| **Settlement price** | Every fill must stay within 5% of the round's CoinGecko reference price (10% while the US stock market is closed). The program rejects anything outside that. |
| **Your minimum** | Signed with the order. The program rejects any settlement that gives you less, scaled down for a partial fill. |
| **Saved 24h (Circles)** | The confirmed output of each matched fill, compared with a Devnet Meteora quote for the same input taken before settlement. Only fills with a matching quote count. A negative value means the pool quoted more, and it is kept in the total. Network fees are excluded. |
| **Rebalance plan** | Current weights from your balances at CoinGecko prices, compared with your target. Assets in your wallet but not in your target are never sold and are not counted in the weights. Trades under $1 are skipped as dust, and the plan never spends more than the wallet holds. |

## How the CoinGecko API is used

| Where | What SAMA takes from CoinGecko | Why |
|---|---|---|
| Matching rounds | Reference price for each tokenized stock | Every ring settles at one shared price, checked by the 5% / 10% price guard |
| Swap and Rebalance | Price and 24h change | Shows what you sell and receive in USD, and builds the rebalance plan |
| Markets | Price history (candles), market cap, volume, supply, range | Chart and key stats for each token |
| Markets and Home | News for each asset | Context before you trade |
| Gap Monitor | Reference price compared with a Jupiter mainnet quote | Measures how far a pool quote is from the reference price |

**Endpoints used:** `/simple/price`, `/coins/{id}`, `/coins/{id}/ohlc`, `/coins/{id}/market_chart`, `/coins/markets` and `/news`. The key is read on the server only (`COINGECKO_PRO_KEY`, or `COINGECKO_API_KEY` for the Demo plan) and is never sent to the browser.

Every screen that shows CoinGecko data carries the CoinGecko logo next to it, linked to coingecko.com, and the sidebar shows it on every page.

## How Solana is used

- **Settlement program (Anchor).** Holds no funds. An order approves only the amount you sell and records your minimum. A ring of up to four wallets settles in one atomic transaction, so if one leg fails nothing moves.
- **Orders.** One signature places the order in the current round (about 30 seconds). You can cancel while the round is open, and close an ended or expired order without SAMA's help.
- **Leftovers.** The unmatched part stays in your wallet. You can swap it in a Meteora pool with a separate signature (Jupiter on mainnet).
- **Wallets.** Phantom, Solflare or Backpack, or an embedded wallet created through Privy when you sign in with email.
- **Sign-in.** Sign In With Solana. The backend checks that the order on chain matches what was registered, so `min_receive` can't be loosened after signing.

## Safety and trust

- **Non-custodial.** SAMA has no vault and no balance. Tokens move directly from one wallet to the next.
- **Limited approval.** An order approves only the amount you sell. Nothing else in your wallet is approved.
- **Your minimum holds.** The program rejects any settlement that gives you less, scaled down for a partial fill.
- **All or nothing.** Every leg of a ring settles in one transaction. If one leg fails, nothing moves.
- **Price guard.** Every settlement must stay within 5% of the round's CoinGecko reference price (10% while the US stock market is closed).
- **Exits always work.** You can cancel while the round is open, and close an ended or expired order without SAMA's help.
- **You sign every order.** Nothing trades for you, including the AI.
- **Open program.** The SAMA program on Devnet is [`DS2j…LTxm`](https://explorer.solana.com/address/DS2jsGXHzJGdovHDCzMBjDeNY3UHBX9jA9icwxjiLTxm?cluster=devnet).

Some things still depend on trusting SAMA: a keeper posts the prices, the matcher picks the rings, and order details are not private. The [security model](https://docs.samafi.xyz/security/) explains each one.

## Fees

- **Protocol fee:** none at present.
- **Network fees:** normal Solana fees, paid in SOL.
- **Leftover swaps:** the venue's own fee and price impact (a Meteora pool on Devnet, Jupiter on mainnet).
- **New Circle:** a one-time $1 fee.

## Repositories

| Repo | What it is |
|---|---|
| [sama-finance-fe](https://github.com/sama-fi/sama-finance-fe) | This app (Next.js 16, Solana Kit, Privy) |
| [sama-rust-backend](https://github.com/sama-fi/sama-rust-backend) | Rust API: auth, prices, rounds, order registration |
| [sama-contracts](https://github.com/sama-fi/sama-contracts) | Anchor settlement program, ring arithmetic and Devnet tooling |
| [-sdk-sama](https://github.com/sama-fi/-sdk-sama) | TypeScript SDK for the program |
| [sama-docs](https://github.com/sama-fi/sama-docs) | Documentation site |

## Run it

### Fastest: use the live app

1. Open [app.samafi.xyz](https://app.samafi.xyz).
2. Sign in with email, or connect Phantom, Solflare or Backpack set to Devnet.
3. Get a little Devnet SOL from [faucet.solana.com](https://faucet.solana.com), then claim test USDC and stock tokens from **Faucet** in the app. The Faucet has a human check, and each token has its own 24-hour cooldown plus daily limits.
4. Try **Swap** (for example NVDAx to TSLAx), then **Rebalance**, then follow the round in **Explorer**.

### Run the frontend locally

Requirements: Node 20.9 or newer (22 for the tests) and pnpm 10.

```bash
git clone https://github.com/sama-fi/sama-finance-fe.git
cd sama-finance-fe
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

Open [localhost:3200](http://localhost:3200).

`.env.example` already points the app at the hosted Devnet API, so you don't need to run the backend:

```bash
NEXT_PUBLIC_API_URL=https://api.samafi.xyz
NEXT_PUBLIC_CLUSTER=devnet
NEXT_PUBLIC_RPC_URL=https://api.devnet.solana.com
NEXT_PUBLIC_RPC_WS_URL=wss://api.devnet.solana.com
```

Sign-in goes through Privy, for both email and wallet extensions. To sign orders locally, set `NEXT_PUBLIC_PRIVY_APP_ID` (and `NEXT_PUBLIC_PRIVY_CLIENT_ID` if your Privy app uses one) from your own Privy project, and add `http://localhost:3200` to its allowed origins. Without it, the app runs read-only: Markets, prices, Circles and Explorer work, but you can't sign in.

Optional variables. The ones without `NEXT_PUBLIC_` stay on the server:

| Variable | Used for |
|---|---|
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | The human check on the Faucet |
| `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | Smart advice and chat (any OpenAI-compatible gateway) |
| `FMP_API_KEY` | Analyst ratings in Markets |
| `SEC_USER_AGENT` | Company figures from SEC EDGAR |

Restart `pnpm dev` after you change `.env.local`. The full guide is at [docs.samafi.xyz/setup](https://docs.samafi.xyz/setup/).

### Run the full stack locally (optional)

Only needed if you want your own API instead of the hosted one. You need Rust (stable) and a CoinGecko key (a free Demo key works).

```bash
git clone https://github.com/sama-fi/sama-rust-backend.git
cd sama-rust-backend
cp .env.example .env
# Edit .env: set SAMA_JWT_SECRET (32+ random characters) and COINGECKO_API_KEY (or COINGECKO_PRO_KEY)
cargo run -p sama-api        # listens on 127.0.0.1:8080
```

Check it: `curl http://127.0.0.1:8080/readyz` and `curl http://127.0.0.1:8080/v1/prices`.

Then point the frontend at it in `.env.local` and restart `pnpm dev`:

```bash
NEXT_PUBLIC_API_URL=http://127.0.0.1:8080
```

Add `localhost:3200` to `SAMA_ALLOWED_DOMAINS` and `http://localhost:3200` to `SAMA_ALLOWED_ORIGINS` in the backend `.env` (the example file already does). On Windows without MSVC, use the GNU toolchain, as described in the backend README.

The Anchor program is already deployed on Devnet (`DS2j…LTxm`), so you don't need to build it. To read or test it, see [sama-contracts](https://github.com/sama-fi/sama-contracts): `cargo test -p sama-core` runs the settlement arithmetic tests on the host.

All keys stay in `.env` files, which are git-ignored. Only the `.env.example` files, which hold no real values, are committed.

### Checks

```bash
pnpm check   # typecheck and tests
pnpm build
```

## Honest status

SAMA runs on **Solana Devnet**. A **Devnet** badge in the top bar shows which network you are on.

- Tokens are test tokens with no market value.
- Test agents place most orders, so volume and Circle figures reflect test traffic, not real demand.
- Orders are limited to $1 to $10,000 on Devnet.
- The settlement program has **not been externally audited**. Mainnet needs its own deployment, real asset mints, an audit and a multisig.
- Rebalancing manages exposure. It can't guarantee higher returns, and a counterparty is never guaranteed.

Read [Limits and honest status](https://docs.samafi.xyz/limitations/) before relying on any number you see.

## Questions

<details>
<summary><b>What if nobody matches my trade?</b></summary>

Nothing moves, and your tokens stay in your wallet. That is a valid result, not an error. An order settles only in the round it was placed in, so you can place a new order in a later round, or finish a partial fill with **Swap the rest**.
</details>

<details>
<summary><b>Do I pay fees?</b></summary>

SAMA currently charges no protocol fee. You pay Solana network fees in SOL. A leftover swap pays the venue's fee and price impact, and opening a new Circle costs a one-time $1.
</details>

<details>
<summary><b>Can SAMA take my tokens?</b></summary>

No. The program can move only the amount you approved, and only inside a settlement that gives you at least your minimum.
</details>

<details>
<summary><b>Are my orders private?</b></summary>

No. The token you sell and the amount are public on chain, and the operator sees every order detail.
</details>

<details>
<summary><b>Is SAMA audited?</b></summary>

Not yet. SAMA is early-stage and runs on Devnet only.
</details>

<details>
<summary><b>Is this investment advice?</b></summary>

No. SAMA coordinates the trades you choose, and Smart advice only explains and proposes. Neither gives investment advice. SAMA is not available in restricted regions.
</details>

## Attribution

Price, market and news data by [CoinGecko](https://www.coingecko.com).

## License

[ISI]

## Links

| | |
|---|---|
| **Website** | [samafi.xyz](https://samafi.xyz) |
| **App** | [app.samafi.xyz](https://app.samafi.xyz) |
| **Docs** | [docs.samafi.xyz](https://docs.samafi.xyz) · [How matching works](https://docs.samafi.xyz/matching/) · [Security model](https://docs.samafi.xyz/security/) |
| **Support** | [support@samafi.xyz](mailto:support@samafi.xyz) |

---

<div align="center">

Built by **NGDKLabs**

</div>
