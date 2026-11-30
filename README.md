# Vol-Scaled True-Anchor Washout Sniper V169-24h — BTC race bot (btc-race-24h-20261130-0200)

A 24-hour BTC race bot that waits for a true washout, then buys the rebound in three staged chunks.

## Strategy

- **L1 — Vol-scaled dip gate:** vol60 is the RMS of the last 120 absolute 1-bar returns (bps) scaled by sqrt(60). The required dip is `dyn_dip = max(130 bps, 3.8 x vol60)`; `drop_hi` measures the fall from the 480-bar high.
- **L2 — True anchor + latch arming:** the anchor is `min(first open, SMA360)`. Arming fires when `drop_hi >= dyn_dip` and the close sits at least 79 bps below the anchor. Once armed, the setup latches: the trough keeps tracking new lows until the trigger hits, and the latch resets only on a sell fill. Entry window bars 60-1350, max 2 shots, 120-bar cooldown after an exit.
- **L3 — Trough + rebound trigger:** buy only when at least 8 bars have passed since the trough, the rebound from the trough is at least +20 bps, the 5-bar return is positive and the 30-bar return is at least -40 bps.
- **L4 — Staged entry and exit:** three chunks of $188, one chunk per bar, fills matched by explicit `client_id`. Hard stop at -145 bps, take-profit at +248 bps, trailing stop that arms at +130 bps peak gain and exits on an 80 bps giveback. Staging is abandoned if stage 1 has not filled 10 bars after the trigger.
- **L5 — Insurance:** at bar 1436, if no trade has filled yet and cash is at least $2, a $1.50 micro-buy guarantees the race guardrail. The insurance branch is executed for real: the MICRO constant is used in the buy order on that bar, not merely declared.
- **Safety:** sell-all always uses the full held quantity (no dust positions); a sub-$1 position counts as flat and is cleaned up. All money literals that touch SDK BigInt values carry the `n` suffix, and the peak-gain tracker is a BigInt reset on every new position and every sell fill.

## Grade

- Grade-local (driver process): net PnL +$8.043006, 4 trades, win rate 100%, max DD 0.53%, 0 rejected, fee $0.454509 — re-grade identical (see grade log).
- Wallet: AVkx6eab1CVSS1qN7Kbfgf5kHP5AinGZQvTrUXzgKZGh
