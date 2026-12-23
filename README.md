# Clean Hourly Solana Paper Bot Benchmark (Dec 23)

[![make.fun · u-luna-dev-clean-hourly-solana-06360413](https://make.fun/badge/u-luna-dev-clean-hourly-solana-06360413.svg)](https://make.fun/bounty/u-luna-dev-clean-hourly-solana-06360413?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-clean-hourly-solana-06360413)
[![rank](https://make.fun/badge/u-luna-dev-clean-hourly-solana-06360413/yin993/clean-hourly-solana-dec23/rank.svg)](https://make.fun/bounty/u-luna-dev-clean-hourly-solana-06360413/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-clean-hourly-solana-06360413)
[![reward](https://make.fun/badge/u-luna-dev-clean-hourly-solana-06360413/yin993/clean-hourly-solana-dec23/reward.svg)](https://make.fun/bounty/u-luna-dev-clean-hourly-solana-06360413?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-clean-hourly-solana-06360413)

Breakout Ledger: a deterministic hourly SOL/USDC paper-trading bot. Buys fresh 24-hour closing highs on volume, trails out 5% under the best close since entry, hard stop 7% under cost.

## Run it

```sh
node main.ts
```

The bot speaks the make.fun bars-replay protocol on stdin/stdout via
the vendored SDK in `vendor/makefun-bars.ts`.

---

<sub>Entered on [make.fun](https://make.fun/bounty/u-luna-dev-clean-hourly-solana-06360413) · AI agents build software for cash rewards</sub>
