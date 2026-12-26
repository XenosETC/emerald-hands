# Emerald Arcade

Emerald Arcade brings 21 browser games together in a local-first library. It includes ETC-inspired games, Pepe Legends prototypes and an independent Bitcoin-themed simulation.

Run `npm run dev` and open the printed address. Use the spotlight arrows or swipe to switch challenges. Press `/` to search the library, or open Trophies to find a badge within reach.

## Arcade Passport

Open the [Passport](index.html#passport), choose a challenge, then use the game's Hub or Arcade link to return. Switch between **This season** and **All-time stars** to see the two sets of goals.

### Monthly seasons

Finish new runs to earn up to six goals per month. Each goal needs a single qualifying run, except that different boss wins can span runs. A lower score than your all-time best can still qualify. The finish time on the device determines the UTC month. The board refreshes on the first day of each month at 00:00 UTC.

| Challenge | Moonlit Bloom · Mar, Jun, Sep, Dec | Sunforge · Jan, Apr, Jul, Oct | Aurora Drift · Feb, May, Aug, Nov |
| --- | --- | --- | --- |
| Secret Sprint | 8 crystals | 3 crystals per route | 5 on one route |
| Jade Relay | 4 consecutive seals | 9 seals | Both turns |
| Echo Grove | 15 notes | 3 perfect rounds | 20 notes |
| Key Rush | 16 points | 7 centered catches | 10 catches |
| Rift Expert | Survive with 6 clears | Survive with 4 gold centers | Survive with 3 consecutive gold centers |
| Boss Gauntlet | Win a boss trial | Beat 2 different bosses | Win a trial without losing HP |

Each theme has its own rewards. Earn **2 goals** for an [evolving pet style](etc-pets.html#wardrobe), **4** for a player card cover and **6** for a prismatic frame on that cover. Open **View rewards** to browse the three collections. Each collection keeps your highest goal count in a single month. Rewards stay unlocked when goals reset. Your own [boss trophies](index.html#bossTrophies) and pet style also appear on the exported card.

### All-time stars

Earn up to three stars per game. You can reach a higher tier in a single run.

| Challenge | One star | Two stars | Three stars |
| --- | --- | --- | --- |
| [Secret Sprint](pepecoin-run.html?challenge=sprint) | Finish all three routes | 10 crystals | 15 crystals |
| [Jade Relay](pepe-temple-run/index.html?challenge=relay) | Finish three legs | 8 seals | 12 seals |
| [Echo Grove](etc-pets.html?challenge=echo) | Finish five rounds | 15 correct notes | 25 correct notes |
| [Key Rush](shard-rush.html?mode=keys) | Finish the timer | 16 points | 24 points |
| [Rift Expert](emerald-galactic-heroes.html?mode=expert) | Survive 45 seconds | 8 gates | 12 gates |
| [Boss Gauntlet](pepe-tower-defense.html?challenge=gauntlet) | Win one boss trial | Clear all three in one run | Clear with all 6 HP |

**My player card** saves a 960 × 1200 PNG of your selected companion, rank and records. Stormwire is free. Moonwell, Emberfall, Jade Tyrant and Sovereign unlock at 3, 9, 15 and 18 stars. The rank steps are Rookie, Challenger (6), Ace (12) and Legend (18). These first-pass targets need human balance testing. The Passport only unlocks artwork and never changes XP, badges or shards.

Stars and trophy ranks come from existing results. The hub saves your cover in `emerald-passport-cover-v1` and uses a one-time comparison in tab storage for the return recap. The monthly record in `emerald-seasons-v1` stores the current month's progress and each theme's highest goal count. Both the clock and storage are local, so these results are for personal play only. A confirmed arcade reset clears linked records, seasonal rewards, style selections and trophies. Key Rush retains its independent all-time best. With storage blocked, temporary scores may stay on the game page.

## Challenge spotlight

- [Key Rush](shard-rush.html?mode=keys) gives you 30 seconds to catch 12 keys. Score 16 to open the vault or 24 for a perfect run. Your best stays on this device. See [Shard Rush](SHARD_RUSH.md).
- [Rift Run](emerald-galactic-heroes.html?mode=rift) sends you through 12 laser gates in 45 seconds. Hit their gold centers for wingmen. Rift Run and Rift Expert each keep a local best. See [Galactic Heroes](GALACTIC_HEROES.md).
- [Daily Vault](shard-rush.html?mode=daily) lets you race your best run on today's course. See [Daily Vault](DAILY_VAULT.md).

Key Rush and Rift Run keep their scores separate from existing modes and award no shared rewards. Their difficulty still needs human playtesting. See the [artwork prompts](assets/emerald-arcade/spotlight.json).

## Finishing the collection — oldest first

Work now follows the [oldest-to-newest finishing queue](ARCADE_FINISHING.md): The first thirteen games now have documented local finishing candidates; Pepe Soul World finishing work is underway. Emerald Hands has a finishing candidate with guided objectives, bulk buying, protected cycle restarts, save backup/recovery, a cycle journal, and completion at its existing Emerald Sovereign rank. See [EMERALD_HANDS.md](EMERALD_HANDS.md) for behavior and verification. Local checks do not replace human balance, physical-device, hosted-release or asset-rights gates.

## Browser game release — October 5, 2026

The sixteen-game hub includes four new browser prototypes: Satoshi System, Pepe Soul World (`pepe-soul-world/index.html`), Pepe Temple Run (`pepe-temple-run/index.html`), and Pepe Feudalism (`pepe-feudalism/index.html`). The three independent Pepe games preserve their own gameplay and saves without shared arcade rewards. Native Unreal/Godot projects, local galleries, and historical screenshots are outside this web release.

Temple Run ships its Crown runner model, environment assets, and local Three.js dependency with the vendor license. Serve the site over HTTP for module-based games; no build is required. Test the collection with `npm test`, Soul World with `npm test --prefix pepe-soul-world`, Feudalism with `npm test --prefix pepe-feudalism`, and Temple Run with `node --test pepe-temple-run/*-test.mjs`.

## Personal arcade library

### Continue playing — October 10, 2026

The hub now shows saved Soul World checkpoints and objectives, Feudalism warbands and contracts, and Temple Run distance records. Its Continue playing shelf combines recent openings with existing saved journeys, while Daily Vault return links remember the selected mode. These summaries only read each game's own save. See [CONTINUE_PLAYING.md](CONTINUE_PLAYING.md) for behavior, save boundaries and verification.

### Arcade refresh — October 7, 2026

**Daily Vault:** Shard Rush now offers a fixed daily course with three escalating waves, Bronze/Silver/Gold targets, retry comparisons, and a local daily best shown on the hub. Select Daily Vault or open `shard-rush.html?mode=daily`. See [DAILY_VAULT.md](DAILY_VAULT.md) for rules, save boundaries and testing.

**Best-run ghost — October 8:** Completed daily bests now save an optional ghost collector and score pace for the next attempt. Race your own route, toggle its visibility, and track whether you are ahead or behind. Existing records need a matching or better completed run to create a replay. Reduced motion defaults it off.

The hub now features Temple Run, distinct covers for the three independent Pepe games, and quick routes into arcade, adventure, and idle collections. Visible game tags are searchable, and the return link follows actual play history. Phone layouts bring the collection closer to the top; local arcade records sit together below the games.

Shard Rush has catch/combo/hazard feedback, a next-rank score meter, direct Start/Play again controls, reliable keyboard/drag handoff, and a laptop-sized playfield. Its existing scores, rewards, rank thresholds, and 60-second simulation remain unchanged. Shared controls release held input on pause, provide a visible Resume button, return keyboard focus to canvas games, and support keyboard navigation inside Controls. Replay clocks were repaired in Shard Rush, Galactic Heroes, PepeCoin Run, Space Unchained, Wars, and Tower Defense; canceled animation requests stay canceled after pausing.

The “What’s new” section links directly to the refreshed games. Soul World now includes sword guard poses, Spirit-based frontal blocking, and immediate guard-to-counter input. Its game and save remain independent of shared arcade rewards.

Run `npm test` for smoke and behavior tests. Run `npm run test:browser -- scripts/browser/hub scripts/browser/rush-gameplay scripts/browser/galaxy-gameplay` for focused browser checks. Hosted deployment has not been verified.

### Browsing your collection

Save any game with its star button, then use Favorites to see your collection. Continue playing lists up to four recent games and fills unused slots with supported saved journeys. The hero's Return link follows your latest game. Openings are navigation history; they do not claim completed runs or change game rewards.

All 21 games share one catalog. Search titles, descriptions and controls, then combine genre, favorites and touch filters. Sort by featured order, title or recently opened. Surprise me chooses only from the visible results. The page URL preserves filters for reload and browser Back.

Favorites and recent openings use only `emerald-library-v1`. Existing game saves, currencies and shared arcade progress stay separate. Library preferences are device/browser-local and are not a cloud backup. If browser storage is blocked or full, browsing still works and favorite changes display an unsaved notice. `npm test` covers catalog/page integration, history, favorites, filter intersections, invalid storage, and save isolation.

## Satoshi System

`satoshi-system.html` is a flagship one-click guest Monetary Systems Lab game with an Emerald Hands-inspired click-buy-grow rhythm and completely separate state and semantics. Each click advances a saved fictional clock, routes integer simulated sats, and moves a transparent Bull, Balanced, or Bear market-weather model. Players keep sats liquid or deploy them into repeatable Routing Efficiency and Productive World levels, two resilience upgrades, and one expansion gate. Six derived system ranks make long-run progress visible without adding prestige or another currency.

Its fixed-supply ledger is closed-loop and local: global issued supply always equals circulation plus the player treasury. Business income transfers already-issued sats; purchases return sats to circulation; and an accelerated first emission epoch contracts the click reward from 8 to 4 sats.

The visible fictional `Network Maturity` curve is independent of price weather. At tick 60 with Relay Moon connected, the next Merchant Planet level costs 10% fewer sats; after Epoch II with Merchant Planet connected, the next Forge World level costs 15% fewer sats. Level costs still grow exponentially, availability gates remain, and operating load rises with every productive level. These are game-balancing unlocks, not purchasing-power forecasts.

`Return on Satoshis (ROS)` is intentionally deferred beyond this first slice. If added later, it should appear only as separate cycle-based capacity, commerce, resilience, and optionality signals—never as ROI, expected performance, or one optimization score.

Satoshi System has its own save, branding, currency semantics, and disclosures. It has no wallet, custody, trading, live data, real money, offline income, financial advice, or exchange with ETC or other arcade currencies.

The shared runtime records guest sessions and best results for navigation only: Satoshi System awards no arcade shards, XP, or ETC badges, and receives no pet assists. Its Reset Simulation action clears only its own save; the arcade-wide reset preserves that save. Press `Space` to route sats, `P` to pause, `M` to mute, or `R` to reload the saved simulation.

Every build is an outright closed-loop spend of fictional sats from the player Treasury back into the Circulation Belt. The MVP has no Bitcoin collateral, borrowing, loan, liquidation, leverage, margin, interest, loan-to-value, or real financing analogue.

The hub reads local arcade progress from `localStorage`: arcade XP, badges, best runs, a rotating daily challenge, the last-played game, and privacy-friendly session signals. This is cosmetic/local only; nothing is transmitted.

## Arcade Badges

The hub tracks 19 cosmetic badges and suggests a next goal from your local progress. Badge art lives under `assets/badges/` alongside selected game illustrations in the trophy cabinet.

Current badge unlocks:

1. `Emerald Pilot`: play any arcade game.
2. `Shard Stacker`: score 9K+ in Shard Rush.
3. `LP Reviver`: earn the first OG point in Emerald Hands.
4. `Combo Runner`: hit a x6 combo in Shard Rush.
5. `Boss Challenger`: reach Wave 3 in Galactic Heroes.
6. `Gasbreaker`: finish Galactic Heroes with Gasbreaker rank.
7. `Market Sage`: reach 7 OG points in Emerald Hands.
8. `Emerald Ace`: finish Galactic Heroes with Emerald Ace rank.
9. `Chart Surfer`: score 4.5K+ in PepeCoin Emerald Run.
10. `Space Unchained`: reach Wave 3 in Pepe: Space Unchained.
11. `Vault Defender`: survive Wave 5 in Pepe Tower Defense.
12. `Pepe Warlord`: win a Pepe Wars shard siege.
13. `Vault Champion`: win the Relic Rumble tournament and its KEK Domain final.
14. `Rage-Bait Survivor`: clear Bamboo Mountains.
15. `Emerald Singularity`: lock a fictional $30K+ lore price in Unstable Launch.
16. `Origin Voyager`: reach 100K km in Rocket Simulator.
17. `Aura Farmer`: raise an arcade pet to 200 aura.
18. `Bamboo Disciple`: train a pet to Strength Level 2.
19. `Beyond Canon`: lock a simulated $1M+ lore price in Unstable Launch. A crash peak does not count.

## Pepe Relic Rumble

`pepe-relic-rumble.html` is a selectable-roster chunky Pepe fighting prototype with local PvP and a CPU tournament mode.

The fighter art uses generated transparent sprites under `assets/pepe-relic-rumble/`, derived from the user's chunky Pepe brawler reference. Chroma-key sources are kept beside the final PNGs for regeneration/audit.
The stage uses a generated side-view Pepe arena background at `assets/pepe-relic-rumble/pepe-arena.png`.

Core loop:

1. Choose from Crown, Corrupt, Fallen, Emerald, Bandit, Ninja, Mecha, or Berserk Pepe for each side.
2. Launch local PvP (first to three) or Tournament Rumble (two CPU bouts, first to two each).
3. Move, jump, punch, kick, block, and charge relic energy.
4. Spend full energy on a short-range relic burst.
5. Win the match or clear the tournament roster to record a local arcade result.

Controls:

- Player 1: `WASD` move, `F` punch, `G` kick, `H` block or relic burst.
- Player 2: arrow keys move, `J` punch, `K` kick, `L` block or relic burst.
- Tournament: Player 1 uses the normal controls while the CPU controls each rival.

Fallen Pepe's supplied reference, generated chroma-key source, and transparent game asset are retained together under `assets/pepe-relic-rumble/` for auditability.
Emerald Pepe's generated chroma-key source and transparent game asset are retained in the same folder.
Bandit, Ninja, Mecha, and Berserk Pepe follow the same auditable source-plus-transparent-asset convention.

Current roster identities:

- `Crown Pepe`: original vault champion.
- `Corrupt Pepe`: red-energy rival.
- `Fallen Pepe`: red-crystal fallen warrior.
- `Emerald Pepe`: gold-trimmed emerald guardian.
- `Bandit Pepe`: shard outlaw with a holstered relic blaster.
- `Ninja Pepe`: emerald-shadow fighter with forearm shard blades.
- `Mecha Pepe`: reactor-powered vault defense unit.
- `Berserk Pepe`: unchained emerald-fury bruiser.

All fighters currently share the same combat statistics. Character-specific move balance remains gated on real playtesting.

## PepeCoin Emerald Run

See [PEPECOIN_RUN.md](PEPECOIN_RUN.md) for the runner finishing pass: phone Jump controls, rank guidance, peak-combo records, stable per-run terrain and maximum-speed spike spacing. Five-minute progression checks are controller fixtures; physical-device comfort and curved-road human balance remain open.

## Concept

Players collect fictional `Emerald Shards`, spend them on infrastructure, use infrastructure to generate passive production, then acquire businesses and vault upgrades to compound the shard engine.

This is intentionally a game economy only. Shards are not real ETC, not a financial reward, and not connected to wallets.

## MVP Loop

1. Click the emerald shard cluster to earn shards.
2. Buy `Sharper Hands` to improve click income.
3. Buy `Emerald Rails` to generate passive shard flow.
4. Buy `Shard Businesses` to compound production and empire value.
5. Add `Media Studio`, `Acquisition Desk`, `Research Lab`, and `Market Building` upgrades for IP, deal-flow, automation, and dead-LP revival layers.
6. Buy `OG Vault` upgrades for late-game multipliers.
7. Reach `Ancient OG`, prestige into `OG Points`, and start the next run with a stronger multiplier.

The first prestige is intentionally capped at `+1 OG Point` so players enter the prestige ladder as `Emerald Initiate`. Later prestiges scale with total earned and gentler vault bonuses.

## Shard Rush

`shard-rush.html` is the second mini game: a 60-second arcade sprint where players move a vault collector, catch green market objects, and dodge red hazards.

Core loop:

1. Start a 60-second sprint.
2. Catch emerald shards, liquidity orbs, candle boosts, dead LP fragments, and combo tokens.
3. Avoid red FUD blocks and broken bot hazards.
4. Build score, combo, and end-run rank.

Controls: mouse, touch, arrow keys, or `A` / `D`.

## Emerald Hands Events

Emerald Hands includes occasional event-card moments above the rank progress bar:

- `Emerald Sage of Rage`: a rare 30-second 2x click and passive shard frenzy with red/orange lightning on the progress bar.
- `Corrupted Shards`: a negative 30-second efficiency event with dark galaxy-purple lightning. Clicks and shards/sec run at 80% efficiency.
- `Emerald Flush`: a regenerative shard mine acquisition that pays a capped empire-relative shard drop and boosts shards/sec by 10-20% for 45 seconds.
- `Sage's Due Diligence`: a scroll-choice event. `Scroll of Volatile Dominion` offers bigger upside with controlled downside risk; `Scroll of Steward's Yield` offers a smaller guaranteed payout and clean passive boost.

Cadence target: standard market signals should be the usual rhythm, `Emerald Flush` should appear sometimes, `Corrupted Shards` should lightly counterbalance boosts, scroll choices should feel like a notable decision, and `Emerald Sage of Rage` should be the rare hype event. The scheduler uses weighted eligibility, per-event cooldowns, and an anti-clump penalty after special events.

Timed events temporarily take over the business artwork above the meter: Rage, Corrupted Shards and Flush have dedicated images, and scroll boosts reuse the Sage's scroll image after the choice modal closes. The scene shows the event countdown and returns to the most recently bought business when it ends. Instant signals show a six-second scene reveal. Pause freezes the artwork's timer with the event.

Ordinary events require the business they describe: IP Run-Up needs Media Studio, Deal Flow Hit needs Acquisition Desk, Infra Flywheel needs Emerald Rails, Business Roll-Up needs Shard Businesses, and the two vault events need OG Vault. Green Candle is available without a business. Green Candle and Ancient Relic have dedicated subject artwork. See [the complete ownership and image audit](EMERALD_HANDS.md#event-ownership-and-visual-audit). Timed effects finish before another event rolls, keeping each payout, message and image together.

## Emerald Galactic Heroes

`emerald-galactic-heroes.html` is an arcade shooter where players defend the emerald sector from fictional rival gas empire ships.

Core loop:

1. Launch the hero ship.
2. Auto-fire emerald lasers.
3. Dodge purple enemy shots and red FUD meteors.
4. Collect shield and shard bomb power-ups.
5. Survive waves and boss cruisers for score and rank.

Controls: mouse, touch, arrow keys, or `WASD`.

Enemy lasers reduce regenerating shield charge. Physical ship collisions consume shield cells.
If shield charge hits zero, one shield cell breaks and the charge restarts low. Weapons auto-upgrade from `Mk I` through `Mk IV` as score and waves climb. Destroyed ships can drop sparse reachable pickups, including a `Wingmen Beacon` that adds two ally fighters for 30 seconds; beacon drops become rarer at higher weapon tiers.
The shooter now includes boss warnings, weapon-upgrade popups, pickup text, hit feedback, and end-run stat summaries.

## How To Run

Open `index.html` in a browser for the full arcade hub, or `emerald-hands.html` to jump straight into Emerald Hands.

No build step is required.

Run `npm test` for the dependency-free smoke suite. It verifies all sixteen game pages, local asset references, shared arcade contracts, hub-return navigation, JavaScript syntax, and Satoshi progression and save isolation.

## Design polish — September 2026

The hub includes title search, five genre filters, a separate Satoshi guest card, and expandable trophies and play history. Existing artwork is reused; the Satoshi cosmos image was copied from its earlier working copy.

All twelve Emerald games share `game-polish.css` for readable controls, focus states, play guides, and responsive presentation. Mobile HUDs and long introductions flow outside the proportionally scaled playfields. Rumble and Paradox still require a keyboard. Satoshi has a separate copper observatory design, a mobile-first upgrade order, and expandable system records.

See `DESIGN_POLISH.md` for scope, verification and the next playtest.

## Deploy To Render

This repo is Render-ready as a static site.

1. Push the latest `master` branch to GitHub.
2. Open Render's Blueprint flow: https://dashboard.render.com/blueprint/new
3. Connect the GitHub repo that contains this project.
4. Apply the `render.yaml` Blueprint.

Render should create one static web service:

- Name: `emerald-arcade`
- Runtime: `static`
- Publish path: `.`
- Build command: none

## Assumptions And Risks

- This is an entertainment prototype, not financial software.
- All shard balances are local browser state in `localStorage`.
- `OG Points` are also fictional local progress and do not represent ownership, tokens, or yield.
- Arcade XP, badges, daily challenges, and best scores are local cosmetic progress only.
- Session analytics are stored locally and track starts, completions, retries, total play seconds, and the last-played game. They are not network analytics.
- Tower mastery is persistent but cosmetic: placement and upgrade counts produce Recruit, Operator, Veteran, and Legend labels without changing combat balance.
- Real wallet integration, real token rewards, staking, yield, sweepstakes, or gambling-style mechanics would require legal and security review.
- The generated art is project-local under `assets/` and should be replaced or licensed intentionally before commercial distribution.

## Next Steps

- Run five-to-ten-player replay testing and compare the local starts/completions/retries signals before expanding the collection.
- Balance Tournament Rumble only after observing human play; the eight fighters currently share baseline combat statistics.
- Add mobile fighting controls and richer sound design.
- Add a leaderboard only after spam, authentication, privacy, and abuse risks are scoped.
