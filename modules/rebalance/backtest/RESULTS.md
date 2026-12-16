# Backtest of the rebalancing method

## Current review policy

The app uses an absolute five-percentage-point band. It suggests a single order only if the full input at both reference and minimum output brings all weights inside the band. Sales from the same mint require separate reviews after settlement.

From the workspace root, run `node review-rebalancing/cohort-stress.mjs`. With the 300 portfolios below and a modeled 30 bps cost, the full plan generated 6,738 orders. The staged simulation generated 2,107 and left 10 of 109,500 portfolio-days outside the band after action. It assumes a user chooses the best individual order when a repeated sale requires staging, then reviews the next day. With fills of 60% and 30%, the corresponding counts outside the band were 106 and 1,091. These are scenarios, not observed execution rates.

In a separate replay with only these portfolios, the volume preset matched about 0.095% of full-plan input and 0% of staged input. The replay pools each day's orders together and excludes independent swaps, providers and bots. The historical studies below use different policies.

Run: `node modules/rebalance/backtest/run.mjs` (Node 22+). The simulator calls the same `bandStatus` and `sizeTrades`
the app uses. Data: `prices.json`, 365 daily closes (2025-12-08 to 2026-12-07) for 17 tokenized stocks from the SAMA
indexer (CoinGecko Pro). 300 random portfolios of 4 stocks plus 10% USDC. Cost is charged per dollar of order.

## What it shows (30 bps per order, full year, mean over the 300 portfolios)

| Policy                                    | Return  | Volatility | Sharpe | Max drawdown | Turnover  | Rebalances | vs buy & hold |
| ----------------------------------------- | ------- | ---------- | ------ | ------------ | --------- | ---------- | ------------- |
| Buy & hold                                | -11.42% | 27.9%      | -0.25  | -23.2%       | 0x        | 0          |               |
| Calendar daily                            | -10.73% | 30.1%      | -0.17  | -24.7%       | 2.40x     | 364        | +0.69 pts     |
| Calendar weekly                           | -11.27% | 29.9%      | -0.19  | -24.7%       | 0.92x     | 52         | +0.15 pts     |
| Calendar monthly                          | -9.87%  | 30.0%      | -0.15  | -24.2%       | 0.47x     | 12         | +1.55 pts     |
| **Band 5pt / 20% (historical)**           | -10.97% | 29.7%      | -0.19  | -24.5%       | **0.33x** | **5**      | +0.45 pts     |
| Band 5/20 + hold back buys in a downtrend | -10.52% | 28.2%      | -0.20  | -23.2%       | 0.59x     | 65         | +0.90 pts     |

## Honest reading

- Rebalancing beat buy & hold by 0.2 to 1.6 points in this sample. That is small, and every policy still lost money:
  these stocks fell a median 10% over the year.
- Rebalancing did **not** lower volatility or drawdown here (slightly higher). Do not market it as risk reduction.
- The band's measurable advantage is **cost**: about the same result as weekly with roughly a third of the turnover
  (0.33x vs 0.92x) and 5 rebalance days a year instead of 52. Each day can involve multiple orders.
- A monthly calendar scored best on return. A schedule is easy to front-run on a public book, which is the research
  point against it; SAMA seals orders in a batch, which blunts that. Treat monthly vs band as undecided.
- Holding back buys in a downtrend added about 0.45 points over the plain band but needed 65 rebalance days instead of 5 and
  did not improve Sharpe. So it is offered as an optional suggestion, not applied automatically.
- Train/test: the band picked on the first half (2pt/30%) did **not** carry to the second half (-0.47 pts vs the default
  5/20 at +0.05). The default is not tuned, and tuning on one year would be overfitting. 5/20 stays as a research
  starting value.

## Limits

One year, one market regime (falling), one data source. The 300 portfolios share the same market path, so they are not
300 independent trials and no significance is claimed. The cost per order is assumed (SAMA charges no fee; the real
cost is the unmatched part sent to Jupiter, which is unknown until more rounds run). Fundamentals are shown as context
and were **not** backtested; the filings give point-in-time data, but that test has not been built.

## Partial rebalancing (tested 14 Dec, `node run-partial.mjs`)

Question: does moving only the assets that broke their band, and only part of the way, beat the historical full rebalance?
Costs swept: 0 bps (order matched inside SAMA) and 45 bps (median Jupiter cost measured by `scripts/gapmon.mjs`, 72 quotes,
$1k and $10k, 8 xStocks plus USDC). Variants were fixed before running and reported for both halves of the year.

| Policy (full year)        | Turnover | vs buy & hold at 0 bps | vs buy & hold at 45 bps |
| ------------------------- | -------- | ---------------------- | ----------------------- |
| Band 5/20, full (historical) | 0.33x    | +0.55 pts              | +0.41 pts               |
| Breached only, full       | 0.40x    | +0.56 pts              | +0.43 pts               |
| Breached only, half       | 0.22x    | +0.22 pts              | +0.13 pts               |
| All assets, half          | 0.19x    | +0.20 pts              | +0.13 pts               |

Reading: partial plans cut turnover by 35 to 45% but give up about the same share of the edge, so return per dollar traded
does not improve. In the second half every variant is within 0.1 pts of buy & hold. In that experiment the
partial plan is not offered. `partialTargets` stays in the engine only for this test.

The 45 bps figure is Jupiter against the CoinGecko reference on mainnet, so it also contains any lag in the reference
price. It is a cost for orders that are not matched, not a promise about SAMA's match rate.
