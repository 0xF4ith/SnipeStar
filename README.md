<p align="center"><img src="assets/logo.png" width="420" alt="SnipeStar"></p>

# SnipeStar

**Every coin is a heist. Most of them are traps.**

SnipeStar is a GTA-coin sniper for Solana memecoins with a heist crew inside. Since GTA 6 came out, pump.fun has been flooded with coins riding the narrative: ten copies of the same "official" coin in twenty minutes, most of them rugs. SnipeStar only hunts that narrative. You give Claude one prompt, it puts together a crew of 6 agents, and they run the night: they case every new GTA coin, bust the rugs before a single buy, and only pull the job when the numbers say there's an edge.

> **This is a DEMO.** The coin names and pictures are real pump.fun coins, but every price, listing and trade here is simulated. The decision logic is real code and runs on that simulated market. No wallet, no keys, no real trades.

![SnipeStar](docs/gifs/night.gif)

**[Watch the video](docs/demo.mp4)** · [Run it](#run-it) · [The prompt](#the-prompt) · [The crew](#the-crew) · [Wanted level](#wanted-level) · [The logic](#the-logic) · [The demo night](#the-demo-night)

---

## The demo night

`$184.60 → $2,361.08` between 20:41 and 06:17, with one prompt and zero clicks.

| | |
|---|---|
| Jobs | 54 |
| Mission passed / wasted | 44 / 10 |
| Rugs busted before buying | 38 |
| Double orders killed | 19 |
| 2× / 5× / 10× | 23:23 / 01:08 / 03:14 |
| Best job | $MANATEES +37.3% → +$204.21 at 03:15 |
| Worst job | $Vicewire stop hit → -$73.54 at 03:21 (the crew kept going) |
| Max drawdown | 11.3% |

| Coin | Jobs | Passed | P/L |
|---|---|---|---|
| $Vicewire | 17 | 15 | +$735.13 |
| $MANATEES | 9 | 7 | +$663.75 |
| $VICE | 11 | 9 | +$349.18 |
| $heist | 11 | 8 | +$320.98 |
| $SUNSET6 | 6 | 5 | +$107.44 |

![End of the night](docs/end.jpg)

## Run it

**In the browser.** Open `index.html`. The night plays on a phone; click the phone to replay.

**In the terminal.** Needs Node 18+, nothing to install.

```bash
git clone https://github.com/0xF4ith/SnipeStar.git
cd SnipeStar
node sim.js              # the demo night: seed 5, $184.60
node sim.js 9 300        # another night: seed 9, $300
node sim.js 3 1000       # seed 3, $1,000
```

It prints every snipe, mission passed, wasted, busted rug and killed double order, then the final count.

## The prompt

```
5 solana memecoins tonight, gta narrative only. $184.60. max 3 at once.
case every coin before a buy: mint, LP, dev, holders, who funded them.
score under 70 = skip. slip over 2% = skip. TP + stop on every fill.
log every job with a reason. flat at 06:17. no withdrawals.
```

That's the whole setup. Claude reads it and puts the crew together.

## The crew

![Crew](docs/gifs/crew.gif)

Claude doesn't pull the job alone. It's the boss: it builds one specialist per role and makes the call.

| Crew | Job |
|---|---|
| **BOSS** | Claude. Reads every report, scores the coin 0-100, calls go or skip |
| **LOOKOUT** | watches new GTA pairs, volume spikes and the 50 tracked whale wallets |
| **HACKER** | cracks the contract: mint and freeze authority, LP locked or burned, honeypot test |
| **INSIDE MAN** | goes through the top 20 holders, who funded them, and how much the dev holds |
| **DRIVER** | sizes the entry, picks the route, fills the order and checks the slippage |
| **MUSCLE** | places the take profit and the stop the second it fills, and pulls out when either hits |

The heist bar shows where the current job is: **SETUP** (casing the coin) → **APPROACH** (in the trade) → **GETAWAY** (out with the money).

## Wanted level

![Radar](docs/gifs/radar.gif)

Every coin gets 0-5 wanted stars before the crew touches it. More stars, more heat.

| Stars | Means | What happens |
|---|---|---|
| ☆☆☆☆☆ | score 85+, every check clean | **SNIPE** |
| ★☆☆☆☆ | score 70-84, clean | **SNIPE**, normal size |
| ★★☆☆☆ / ★★★☆☆ | score under 70 | **SKIP** |
| ★★★★☆ / ★★★★★ | a check failed (LP, dev, funders, mint, honeypot) | **BUSTED**, never bought |

The checks on the target card, all six have to pass:

```
mint off  ·  LP locked  ·  dev ≤ 5%  ·  no shared funders  ·  score ≥ 70  ·  slip ≤ 2%
```

The minimap shows the night live: GTA coins as mission markers with their picture, busted rugs as red ✕, whales as blue dots, Claude as the arrow in the middle.

![Busted](docs/gifs/busted.gif)

## The logic

Every minute, for every live coin:

**1. Signal.** The fast average (EMA 5) has to be above the slow one (EMA 20), and volume has to spike.

**2. Case the coin, before every buy, re-entries included.** LP locked, dev wallet under 5%, top 10 holders under 30%, contract clean, and no cluster of top wallets funded by the same wallet. A coin that already paid still gets the full check.

**3. HAR volatility: how far can it move in the next 30 minutes?**

```
ln v = β₀ + β₁·ln RV₁ + β₅·ln RV₅ + β₁₅·ln RV₁₅
σ₃₀  = √(v · 30)
TP   = 1.5 × σ₃₀   (8% to 60%)
stop = 0.7 × σ₃₀   (5% to 22%)
```

A calm coin gets tight levels. A wild one gets room to breathe.

**4. Student-t odds: what's the chance it hits TP before the stop?**

```
p₀  = ln(1/(1−stop)) / (ln(1+TP) + ln(1/(1−stop)))     no-drift odds
p   = p₀ + 1.1 · (T₄(μ/σ) − ½)                           shifted by momentum
EV  = p·TP − (1−p)·stop − fees
score = 70 + (EV − 3%) · 300
```

T₄ is the Student-t CDF with 4 degrees of freedom: fat tails, because memecoins have them. **Score 70 = an edge of +3% after fees. Under that, no job.**

**5. Size.** 20% of the wallet plus more the bigger the edge, capped at 31%. Max 3 jobs at once, and 10% of cash always stays locked.

**6. Exit.** Take profit, stop, a 45-minute time stop if nothing happens, or the 06:17 close.

**7. No double jobs.** A second buy signal on a coin that's already open gets killed before it costs anything.

![Mission passed](docs/gifs/passed.gif)
![Wasted](docs/gifs/wasted.gif)

## The mission log

![Mission log](docs/gifs/log.gif)

Every job gets a line and a reason: **SPOTTED**, **SNIPED** (with score, size and edge), **MISSION PASSED** (take profit), **WASTED** (stop hit), **BUSTED** (and which check failed). In the morning you read the whole night.

## The coins

The 4 coins the crew trades in the demo are real GTA-narrative coins on pump.fun, used for their name and picture only:

| Coin | Address |
|---|---|
| Vicewire | `viCEWiReoWxwmRRfGmWmpP1FFdB8Jm8PzZChVJ9dvg6` |
| Vice Monkey ($VICE) | `6m4V36nDs3DxHAvWntAnUFV7bLtQUaGQqP4hvDcgpump` |
| heist | `GWzYmnPdw4iQT7WsGMjRmacBVjN6VUjWAMmHkZui4Hxn` |
| Vice City Manatees ($MANATEES) | `C3Sh85fPzcffBKwRsUWPNHnXr2YprR9TQ2KzFR34pump` |

Their prices in the demo are simulated and say nothing about the real coins. $SUNSET6 and every busted rug ($FIVESTARS, $ROADKILL, $GTA6INU…) are made up.

## Files

| File | What it is |
|---|---|
| `index.html` | the app on a phone, opens in any browser |
| `engine.js` | the market sim + all the crew logic (same file runs in the browser and in Node) |
| `sim.js` | runs a night in your terminal |
| `assets/` | logo, app icon, coin pictures |
| `docs/` | video, GIFs, screenshots |

## Notes

- **DEMO.** The market is simulated: scripted pump and dump phases plus random noise. Same seed, same night. The numbers above are what the logic does on this simulated market, not real trades.
- No wallet connection and no execution on a real exchange in this repo.
- GTA-inspired look only. Not affiliated with, endorsed by or connected to Rockstar Games or Take-Two. No Rockstar logos, art or characters are used.
- Not financial advice. Real memecoins rug, gap through stops and fill at worse prices than any sim.

## License

MIT
