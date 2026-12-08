# Strategy

The bot trades ETH, SOL and RAY against BTC using a slow trend-following rule on the 15-minute closes. Each asset is judged on its own, with one portfolio-level cap.

1. **Trend measure.** For each asset it keeps two exponential moving averages of the BTC-quoted close: a fast one (8 bars, about 2 hours) and a slow one (24 bars, about 6 hours). It does nothing for the first 24 bars of an asset while the averages warm up.
2. **Entry.** When the asset is not held and its cooldown is over, it buys 30% of total holdings once the fast average has been more than 0.3% above the slow one for 2 bars in a row. The margin and the confirmation filter out brief wiggles that would only cost fees.
3. **Position cap.** At most 2 assets are held at once. ETH, SOL and RAY move together against BTC, so holding all three is mostly one bet. This keeps at least 40% of holdings in BTC.
4. **Exit.** While holding, it sells the whole position (100%) when either
   - the fast average is more than 0.2% below the slow one and the position has been held for at least 4 bars (the trend has turned; the gap and minimum hold stop an immediate flip-flop), or
   - the close falls 4% below the highest close since entry (a trailing stop that limits drawdown; it applies at any time, including inside the minimum hold).
5. **Cooldown.** After any exit it waits 8 bars (2 hours) before it can buy that asset again.

Trades cost 0.3% each way, so the rules are deliberately slow. The bot assumes its orders fill and tracks its own positions. It uses only the close prices and has no randomness, so the same input always gives the same output.
