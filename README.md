# Token Radar

An offline-first radar for tokenless DeFi protocols. It reads a frozen DefiLlama snapshot, ranks the complete house watchlist plus a TVL-ranked early set, and keeps live-token comparables out of that board.

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Jacklagoona/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Jacklagoona/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

[Competition details](https://make.fun/bounty/token-radar-01)

## Run

Requires Node.js 22.18 or later. No package install or network access is needed.

```sh
node main.ts --input /path/to/snapshot.json --output out
```

The output contains `board.json`, `dossier.json`, the static `dashboard/`, screenshots, and `data.js`. Open `out/dashboard/index.html` in a browser.
The competition supplies its sealed snapshot at `/input/snapshot.json`; the snapshot is intentionally not committed here.

## Valuation

The estimate starts with TVL multiplied by the median market-cap-to-TVL ratio of tokenized protocols in the same category. Category medians are shrunk toward the global median with six global pseudo-peers, then clamped to 0.02–1.5x. The estimate applies a small, bounded seven-day TVL trend adjustment and a capped operating-history adjustment. The board exposes the peer count and multiple for every row so thin or fallback comparisons are visible.

This is a relative, snapshot-based screening heuristic—not a token-launch prediction, expected airdrop, investment recommendation, or current market feed. The sealed snapshot cannot confirm token plans, current points programs, eligibility, or future returns. Farm plans prioritize checking official rules, small tests, wallet separation, and explicit loss limits; they never imply an airdrop is guaranteed.
