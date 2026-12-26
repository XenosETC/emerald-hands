# Pepe Tower Defense

## Collectible boss trophies

Open the [trophy case](index.html#bossTrophies) and choose Goblin Warboss, Jade Tyrant, Relic Sovereign or Gauntlet Crest. Select a battleground to inspect your best loss count and jump into the highlighted trial. You choose when to start the fight.

Win a trial with a successful counter and an intact relic to earn its boss trophy. Clear a full three-fight gauntlet for the Crest. Each trophy advances independently across distinct maps. Bronze needs one map, Silver needs three and Gold needs six. Mythic requires a flawless result on all six. Repeat wins on one map can improve that map's record.

The case reads existing trial and gauntlet results, so earlier wins count. Equip one trophy to show it on your Passport and exported PNG. Only that choice is stored in `emerald-boss-trophy-v1`. Trophies never change towers, damage, XP or shards.

## Current campaign

Choose one of six battlegrounds using the previews or the drop-down menu. The displayed battlefield uses the same routes and pads as combat. Turn on **Show route guide** to trace the path to the relic. Twinroot Grove has two lanes. Tideglass Harbor has eight pads. Each map has its own record and build checkpoint.

Start with 180 defense shards and 100 relic health. A fresh defense opens in build mode. Select a defender, then choose a pad on the map or use a numbered pad button. **Plan placement** previews coverage before spending. Send waves deliberately with **Start Wave**, the entry portal or **W**. Dropping a dragged defender on the portal leaves the wave idle. Defend all 50 waves, including major bosses on 20, 35 and 50.

## Major bosses and Boss Trials

During a windup, tap the command beside the boss health bar once or press **F** for Focus or **Z** for Ambush. The first matching key targets the boss even in a crowd. The assigned order keeps working after you release the key. Leave it in place until the bar fills. Ambush counts only while the boss is inside the circle. Direct hits and guard defeats can contribute alongside orders where indicated.

| Wave | Windup at normal speed | Full counter | Miss |
| --- | --- | --- | --- |
| 20 · Goblin Warboss | During the 4-second Stampede warning, Focus for 1.5 seconds or remove 12% of max health. | Slows by 35%. | Charges 35% faster. |
| 35 · Jade Tyrant | During the 4-second ward warning, Ambush for 1.5 seconds or defeat two of the escort guards. | Takes 20% more damage. | Takes 25% less damage. |
| 50 · Relic Sovereign | Focus for 1.25 seconds during the first 3.5-second seal. Ambush for 1.25 seconds during the second. | Moves 20% slower and takes 20% more damage. | Missing both seals grants 16% more speed and 16% damage reduction. Breaking one stops the surge. |

Each outcome lasts three game seconds. The boss recovers for four seconds before winding up again. At 2× speed, the displayed command and countdown use the shorter real-time windows. Pausing freezes the fight. Reduced motion retains the timing and order indicators.

From the map screen choose **Boss Trials** to face just the boss and its guards. Each of six maps offers all three fights. You start with an upgraded defense and 500 extra shards. Some short firing lanes have stronger starting towers. The map, enemies, targeting and upgrade rules match the campaign. To clear a trial, complete a full counter and stop the boss. Losing zero relic health earns **Flawless**.

The picker remembers the lowest health loss on each cleared trial on this device. If browser storage is unavailable, the picker labels those records **this visit**. Practice records stay separate from your saved build, mastery, score and campaign rewards. The [boss portrait manifest](assets/pepe-tower-defense/boss-trials-v1.json) lists artwork and its generation prompt.

To test, start a defense, place a tower and return to Maps. Try the Sovereign and watch for **Crown broken** after both orders. Exit and resume the saved build. Run `npm run test:browser -- scripts/browser/tower-trials scripts/browser/tower-effects` to check the live controls, effects, pause, map records and checkpoint isolation.

## Boss Gauntlet

Choose **Boss Trials → Start gauntlet** to face the Warboss, Tyrant and Sovereign on one battleground. The relic starts with **six HP for all three rounds**. Each fight gives you a fresh formation and 500 shards. Guard damage carries over. A boss breach, zero relic HP or a kill without a full counter ends the attempt. Stop every boss without losing relic health for a flawless victory.

After each win, inspect the remaining HP and select **Next fight** to prepare the next formation. Each round also qualifies as a single trial clear. Only finishing all three counts toward the gauntlet record for that map. **End run**, **Exit** or reloading ends the active attempt. **Retry gauntlet** starts from the Warboss with six HP.

The [Twinroot Grove challenge](pepe-tower-defense.html?challenge=gauntlet&map=twinroot-grove) opens the picker on that map. Tap the map name to compare trial clears and choose any battleground. The map locks between rounds. An unknown map falls back to the current battleground. The six-HP limit is a gameplay tuning choice. The controller tests simulate every map with the starting formations. Run `npm run test:browser -- scripts/browser/tower-gauntlet` to check the phone ladder, reload, deep link and campaign recovery.

## Undo during build breaks

Choose **Undo** or press **U** to reverse the most recent successful placement, upgrade, move or sale. Finish or cancel a pending move or placement preview first. The button's tooltip names the next edit and pad. After an undo the affected pad gets focus.

The last 12 edits are kept in this tab for the current build break. Starting a wave, returning to Maps, restarting, finishing a defense or reloading clears that history. Purchases and sales made during combat cannot be undone.

Undoing a purchase restores the exact cost and removes its mastery credit. Undoing a sale restores the defender and takes back the original refund. Elapsed cooldown and trap time still count. Target changes on surviving defenders stay in effect. A successful undo updates the ordinary build checkpoint. The undo stack itself stays out of the save.

If another tab changes the same build, Undo refuses to overwrite it. Use Maps to load the latest checkpoint. If browser storage is unavailable, edits and undo still work in memory. Reloading can lose those changes.

## Coverage during build breaks

Choose **Coverage** or press **C** between waves. A red dashed stretch is outside direct fire. Green marks the range of one defender and gold marks two or more. The percentages measure road length, with a separate reading for each lane in Twinroot Grove. The overlap percentage is part of the covered total.

Try **Plan placement**, select a defender and compare two empty pads. The overlay includes the proposed defender before you spend any shards. Cancel to restore the current reading or build to keep the change. The overlay closes when combat begins. It excludes Thornkeeper traps, splash and Nova. Fire rate and enemy speed also affect how many hits land.

## Focus Fire and ambushes

| Action | Controls | Effect |
| --- | --- | --- |
| Focus Fire | Tap a foe or press **F** | Mark one target. The first keyboard selection chooses the earliest estimated arrival at the relic. **F** again cycles the remaining threats. |
| Ambush | Tap an empty stretch of road, choose **Ambush** or press **Z** | Prioritize enemies in the cyan circle. **Z** starts near the selected defender's pad or pad 1, then cycles pads. |
| Release | Press **X**, choose **Clear** or tap the mark again | Return to normal targeting. A single mark ends when its foe dies or breaches. All orders expire at the end of the wave. |

Only one order can be active. A defender prioritizes marked enemies in range and uses its own targeting preference to break ties. If there are no eligible marked enemies, normal targeting applies. Thornkeeper traps and Nova retain their usual behavior. The gold lines indicate direct attackers in range. The arrival estimate includes current movement, slow expiry and the selected game speed. Future attacks can change it.

The 92-unit ambush radius and targeting controls are prototype balance choices. Orders are free. They prioritize targets and can interrupt major bosses during windups. Orders carry no separate reward.

Direct hits have a different effect for each defender. Ordered hits use gold for Focus and cyan for Ambush. Watch the entry portal for a major boss's seal. These effects follow the combat clock and stop on pause. Reduced motion disables decorative bursts and camera shake.

## Save behavior

Build phases save locally. The map previews show the saved wave for each checkpoint. Returning to Maps during a wave restores the last build break when you resume. Live enemies, orders, traps and mid-wave earnings do not carry over. Use **Resume** to continue. When an existing checkpoint is present, **Start New Defense** requires a second confirmation. Escape or a change of map cancels it.

An older tab checks the saved build before writing or clearing it. If it has changed, reopen Maps to load the current build. This comparison protects against stale writes but cannot coordinate simultaneous operations across tabs atomically. Use one tab per campaign. Blocked or full browser storage can prevent recovery.

## Verification

Run `node --test scripts/tower-visual-art.test.cjs` for combat and checkpoint tests, including simulated 50-wave clears with earned shards on all six maps. Run `npm run test:browser -- scripts/browser/tower scripts/browser/arcade-deep-play` for browser checks. Additional local Chrome checks exercised held Enter, stale tabs, portal drops and touch orders on a 320 × 568 emulated display. Automated wins use scripted purchases and Nova timing. Human balance, physical touch devices and hosted performance remain open.

## Historical development pass — October 11, 2026

The following notes describe the earlier 12-wave campaign.

Local finishing candidate; costs, tower statistics, waves and mastery thresholds are unchanged.

- Fatal breaches clamp vault integrity to zero and stop remaining combat/wave processing. Results record once and accurately show zero cleared waves when wave one is lost.
- Paused placement/upgrades and wave requests do not spend shards or launch a wave. Repeated keys, modifiers and focused controls do not trigger game shortcuts.
- Blocked mastery and best-score writes retain usable tab state. Invalid or unavailable best-score storage no longer blocks startup. Results focus Rebuild Defense.

Verification: root smoke and 174 behavior tests pass in the workspace and clean staged copy. Three controller fixtures cover fatal breach/duplicate results, paused mutations and storage-failure placement/results. Tests access the private controller through a gateway injected only into the in-memory test source; shipped code has no gateway. Browser placement, upgrades, later-wave balance and full win/loss/replay playthroughs remain to be checked before calling this game fully release-ready.

## Courtyard artwork

The background is now a generated top-down jade/obsidian vault courtyard with frog guardians and edge ruins. It uses an open central floor beneath the existing live path, pads and sprites; a 16% dark wash preserves combat contrast. The old procedural plate remains the loading/failure fallback. Desktop and 390 px phone layout were checked in-browser (375 px page width, no horizontal overflow). Artwork and exact built-in generation prompt: [COURTYARD_ARTWORK.md](assets/pepe-tower-defense/COURTYARD_ARTWORK.md). No gameplay rules changed.

## Opening flow

Start Defense now opens a safe build phase with 180 shards; the player sends wave one explicitly. Repeat launch cannot erase an active defense. Wave control is disabled before launch, during combat and while paused. Tower selection exposes aria-pressed state. A controller fixture checks placement before the first wave and launch guarding; native browser checks confirmed Start Wave enables after launch and disables once combat begins. The objective explicitly states all 12 waves. Full placement/upgrade and campaign playthroughs remain open.

## Slow combat repair

Slow effects now use their defined strengths rather than a fixed 45% slowdown: base Shard Slow 48%, upgraded effects through 82%, and Mage effects 12%/18%. The strongest active slow is retained when a weaker hit refreshes the effect; duration takes the maximum. Evolved Shard Slow applies its strength to nearby creeps. Expiry partway through a frame restores normal movement for the remaining time. This changes effective control balance without changing tower prices or upgrade stats; human tuning remains open.

Controller fixtures verify actual slowed movement and expiry, evolved area strength, weaker-hit handling, and finite coordinates when an enemy starts exactly at a waypoint on a zero-time frame. This pass uses combat fixtures rather than a native campaign win; browser campaign testing remains open.

## Numbered pad controls and target repair

Nine full-size pad buttons now show the selected defender build price or the occupied tower upgrade cost and next level. Buttons disable when paused, outside a defense, unaffordable or maxed. Empty map pads display matching numbers. The existing build/upgrade functions, prices, mastery and saves remain unchanged. Keyboard and pointer activation use the same buttons.

Native browser checks at 390 x 844 built a 75-shard Blaster on pad 1, selected Archer, then built its 105-shard tower on pad 2. The 180-shard budget reached exactly zero, both upgrade labels showed level 2 / 120 shards and unaffordable purchases disabled. Page width was 375 px without overflow. Physical touch comfort and a campaign win remain open. Towers also ignore enemies killed earlier in the same update, preventing wasted shots; a controller regression checks live-target selection.

## Campaign and evolution checks

A campaign meter reports cleared waves out of 12 and vault integrity. The final HUD caps the wave number at 12 rather than displaying wave 13, and results explicitly state cleared waves and remaining integrity. Native launch checked the initial 0/12, 20-integrity display.

A controller fixture uses synthetic clears to exercise all twelve wave-transition rewards: 13,800 wave-bonus points and 1,776 ending shards from a 180-shard start, one Vault Architect result, and fresh replay. It is not a combat win. A separate fixture supplies a 1,000-shard test budget, purchases Shard Slow and all four upgrades for 905 total, verifies level-five evolution / 82% slow / four mastery upgrades, and confirms a maxed tower cannot spend more. Campaign balance and native upgrade playtesting remain open.

## Corner movement repair

Creeps now carry unused movement through corners instead of discarding the remainder of a frame. Controller checks match actual route positions at 30/60/120 Hz and exercise multi-corner boss breach / one-time loss recording. Boss/elite/normal breach damage remains 4/2/1 integrity. This removes a frame-rate-dependent slowdown at turns; campaign pacing still needs human review. This pass uses controller checks, not a native campaign win.

## Real-combat campaign baseline and field guide

Three controller runs use fixed random values 0.1, 0.2 and 0.5, exercising elite-heavy, runner-heavy and normal waves, with scheduled bosses. An automated policy builds Blasters on all nine pads and buys upgrades using only the starting 180 shards and actual combat/wave rewards. It does not grant shards, remove creeps, suppress damage or force clears. All three complete the 12-wave campaign and record victory once. The 0.5 baseline took 9,008 simulation ticks at 30 Hz (about five minutes), scored 158,496 and retained 20 integrity. These are automated controller runs, not native browser wins. A pure Blaster policy can win: mixed-tower necessity and reward pacing remain human balance concerns.

The collapsible defender field guide now displays actual level-one damage, range, effective attack interval, control/splash role and level-three/five upgrade names. Browser selection verified Shard Slow shows 12 damage, 135 range, a 0.60-second interval and 48% slow.

The implemented loop has local coverage for building, evolution, campaign combat/transitions, loss, records and replay, with phone-sized native purchases. Manual upgrades/campaign playthroughs, physical touch comfort, hosted behavior and commercial artwork review remain release gates. The next implementation pass is Pepe Wars.
