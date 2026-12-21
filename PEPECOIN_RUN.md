# PepeCoin Emerald Run

## Practice in the Route Atlas

Choose **Practice** at launch or on the results screen. Pick any of the 24 regions, including the Grand Tour. After a crash the atlas highlights the region where you fell. Selecting a region starts a fresh road there and replaces the previous retry in this tab.

Reach the next route marker or use **End practice** to stop early. The last region runs for 840 m. Practice starts at the opening speed with no powers carried over. The distance counter and progress bar track this region. Watch the route card for coaching specific to the section, from low-gravity jumps to ringing the three bells.

Cross the gold finish line to clear the region. Pickups and obstacles from the next region stay beyond the finish. Choose **Next Region** to advance on a fresh road or **Retry Region** to keep the same terrain and see your previous jumps. **Full Run** starts a scored road in Jade Valley. At the end of Beyond All Worlds, reopen **Practice** to find unfinished regions. You can clear the atlas in any order.

The atlas shows each region's best completed score, farthest incomplete distance or untried status. Only a successful finish updates the best score. These 24 region records reset on reload or when the page closes. Practice grants no arcade points, badges or rewards.

To check progression, clear Jade Valley, choose Next Region, stop early and reopen the atlas. Expect one clear and partial progress in Cosmic Causeway. Retry Jade Valley and crash to confirm the earlier clear survives. Reload to confirm progress returns to zero and the saved arcade best is unchanged.

The [cover artwork](assets/pepecoin-run/emerald-ascent-v1.json) uses the supplied Lineage Stone medallion as a reference. The [region artwork](assets/pepecoin-run/valley-skies-v1.json) appears in the atlas and on the road through Tempest Reach, Stormbreak and Emerald Grove. Both files list the exported images and generation prompts.

## Branching secret routes

In a full run, jump at the **gold arrows** to enter a floating ring. Stay on the road by rolling underneath. The cyan spike cues still work normally. For a shorter approach, choose **Practice → Secrets** and select a route. That starts the surrounding region so you can practice the same entrance.

| Region | Secret route | How to play |
| --- | --- | --- |
| Tempest Reach | Stormwire | Jump at the gold arrows on each bridge to catch a shard over the gap. |
| Lunar Lotus Sea | Moonwell | Tap once to reverse gravity. Watch for two successive shards on the same rail. |
| Volcanic Forge | Emberfall | Tap repeatedly for lift, then let the coin sink through lower vents. |

Collect four of five crystals to clear a route. Each detour lasts about 10.6 seconds of play. A missed crystal costs one chance. Either way, you return to the same jump on the original road. Each clear adds a color to the coin trail for the rest of that attempt. Dash and protected rides show their own colors while active. Reduced motion keeps the clear indicators and removes the trail.

The road, combo clock, score and existing powers freeze during a detour. Branch crystals never increase the arcade score, wallet balance or region count. The atlas shows the best crystal count for each finished detour across full runs, practice and Secret Sprint. Retrying keeps the same entrances and resets the attempt's trail. The [landscape manifest](assets/pepecoin-run/secret-routes-v1.json) lists the artwork and generation prompt.

Run `npm run test:browser -- scripts/browser/runner-secrets` for touch, entry, return and atlas checks. The controller suite in `scripts/frame-clock.test.cjs` also follows the jump cues on rolling terrain and clears all three routes on one scored road.

## Secret Sprint

Open **Practice → Secret Sprint** or visit [the sprint entrance](pepecoin-run.html?challenge=sprint) and select **Start sprint**. Each sprint takes about 36 seconds. Begin on Stormwire, flip gravity on Moonwell and tap to glide through Emberfall. A two-second preview between routes shows your last result and the next control. Pausing also freezes the preview.

Every crystal counts, even on a route where you caught fewer than four. Finishing all three gives a total out of 15. The report shows each route's result. Choose **Retry sprint** for another attempt or **Close** to return to your previous screen with its road retry intact.

The best full sprint total and best individual routes stay in this browser. With storage blocked, they last for the visit. **End sprint** keeps finished routes and discards the partial total. The sprint never changes a road seed, arcade score or region clear.

Finish once, then select **Race my best** in Practice. The pale blue dotted line follows your best run. The counter compares your crystal total at the same checkpoint. The finish screen compares each route separately. Reduced motion keeps the comparison and hides the moving ghost. Only a higher total replaces your recording. Matching a best from an older version adds the missing recording.

Run `npm run test:browser -- scripts/browser/runner-sprint` for the launch link, phone rotation, controls, pause, retry and saved results. Run `node --test --test-name-pattern="Secret Sprint" scripts/frame-clock.test.cjs` for input-driven perfect runs and early-exit checks.

## Perfect Vault and Crystal Dash

The [Lineage coin](assets/pepecoin-run/lineage-coin-v1.json) shows a gold smile and an emerald face during Crystal Dash and protective rides. When the protection ends the classic coin returns. A magnet pickup alone leaves the classic coin in place. The trail follows the player's path and turns off with reduced motion.

Jump when the coin reaches the cyan chevrons. Clearing a purple spike near the top of an unprotected jump earns a Dash charge. The two cyan diamonds beside the coin show the current bank. Press **X** or tap **Dash** just before a spike to break through it. A shrinking cyan ring shows the remaining window. A missed dash expires, but collecting a protective ride before the dash hits returns the unused charge. Pausing freezes the window. Perfect Vault and Crystal Dash grant no extra score or currency.

**Retry Same Road** draws the preceding attempt's jumps as dashed arcs on the same terrain. Only the most recent 256 unprotected jumps are retained in the tab. Traces are visual, with no input playback. The results show perfect vaults and dash hits. A new road clears the trace. Sound and Game info return keyboard focus to the running game.

The opening challenge previously depended on a random roll. A missing spike could let a stationary player collect enough automatic power-ups to earn a high rank. Every ordinary road now starts with a spike at world coordinate 760. When adjacent samples on the opening approach differ by more than 18% of the normalized chart range, a short level stretch leads to a spike at 850 instead. The ground blends back into a smoothed profile before the first gold frog at 1,600. The raw prices still drive the market readout. The first hazard consumes no extra random draws. Cosmic Disco retains its 16,800-unit recurrence.

The 140 ms tolerance either side of the jump apex, two-charge cap and 1.2-second dash window are provisional gameplay choices. The chevrons predict a clearable approach at the estimated speed. They can disappear where the predicted apex jump is unsafe.

### Verification

Run `node --test scripts/frame-clock.test.cjs` and `npm run test:browser -- scripts/browser/runner-depth scripts/browser/arcade-deep-play`. The controller tests cover banking, timing, pause, overlap with other powers, retry traces, opening fairness and seeded generation. Chrome covered an actual timed Space jump on the previously impossible chart peak and a retry on the same road.

An additional 60 Hz controller sweep used 48 seeded starts each on flat, gently rolling and repeating steep prices. All 144 idle runs crashed before gold. On all 144 retries, a scripted jump at the cue earned a perfect vault and reached gold. This samples the opening, with human play, physical phone input and other chart shapes still to verify.

In a separate practice check, a scripted player jumped at the first frame on or after each cyan marker. It reached all 24 finishes on flat, rolling and steep sample charts without a dash, a distance skip or a recorded arcade session. The rolling-chart playthrough is part of the controller tests. These runs use a fixed random sequence, so they cover a sample of possible roads.

## Historical development pass — October 11, 2026

The runner keeps its existing endless score loop and isolated `pepecoin-emerald-run-v1` best score. This pass repairs course continuity and run lifecycle and adds an accessible jump control, landing buffer and visible rank progression. It is a local finishing candidate: core controls/results/replay and progression fixtures pass, with human balance and physical-device gates still open.

## Changes

- New batches append beyond the generated horizon rather than overlapping existing spikes and emeralds. Objects behind the camera are removed to bound long-run storage.
- A late market response is held for the next run, so the ground cannot change underneath a playing coin.
- Active runs cannot be restarted by a duplicate launch. Loss records once, replay focuses the canvas, and results focus the replay button.
- Paused input, repeated keydown and focused controls cannot trigger jumps. Invalid or unavailable best-score storage no longer prevents launch; blocked writes retain a session best.
- Start instructions explain the existing every-third-shard multiplier and 3.2-second collection window.

- A full-width phone Jump button supports pointer and keyboard activation. Pausing disables it and clears queued taps; pointer clicks never queue a second jump.
- A 120 ms landing buffer remembers a tap just before landing. Rolling off a slope now clears grounded state, preventing an unintended airborne jump. Jump impulse is unchanged.
- Live next-rank guidance uses the existing 1,800 / 4,500 / 9,000 / 18,000 thresholds. Results and shared achievements use the highest combo reached rather than the combo remaining at impact.

- Consecutive spikes now have at least 550 world units between their centers. The existing jump takes about 450 units at the 570-unit/s speed cap; the extra gap provides a recovery window. Emerald clusters retain their original spacing and rewards. This deliberately reduces tightly packed spike density.
- Market tapes reject nonnumeric, nonfinite, nonpositive and oversized input. Terrain normalization is computed once when a tape is accepted, rather than rescanning every price for every road point.
- Cache-write failure does not discard usable market data. Run IDs stop delayed hints/results from changing a newer run.

## Verification

Root smoke and 135 behavior tests pass in the workspace and clean staged copy. New actual-controller fixtures cover non-overlapping course extension, cleanup, deferred terrain, duplicate launch/loss and paused/repeat-key input. Existing replay clock regression now ends a run before replaying.

Browser checks use separate localhost origins to preserve user saves. Native launch and Space jump were exercised in the first pass. This pass checked the Jump button, pause/resume, natural loss and replay at a 390 x 844 viewport. The page was 375 px wide, with no overflow, and the canvas retained its 16:9 geometry. A natural phone-sized run ended at 21 points; replay kept that best and reset emeralds/combo. Pointer automation at phone dimensions is not physical-device touch testing.

[Phone result evidence](docs/pepecoin-run-finish-2026-10-11/results-phone.png)

Controller fixtures additionally verify landing-buffer expiry, falling-state correction, pointer versus keyboard activation, pause clearing and peak-combo achievement payloads. High-rank thresholds are fixture checks, not a manually won high-rank run.

The final pass adds two five-minute, 60 Hz actual-controller runs with flat terrain and deterministic random values 0 and 0.5. A synthetic timing player jumps at real spikes; collisions remain enabled. Both reach the speed cap, cross multiple appended batches, keep object counts bounded, exceed 18,000 points and record Ancient Pepe through the normal loss path. This isolates spacing and progression; it does not prove all curved market roads are balanced. Before the spacing repair, the 0.5 run crashed after roughly 101 seconds as repeated jumps lost their recovery window.

Additional fixtures reject corrupt tapes, ensure accepted arrays cannot be mutated externally, prevent stale result callbacks and retain playable results/replay when best-score storage throws. Browser launch, natural loss, replay and pause/resume were rechecked after the final spacing changes on an isolated origin. The five-minute runs and Ancient Pepe result are fixtures, not native browser wins.

## Remaining gates

Physical touch comfort, sustained human jump timing, high-rank pacing and hosted behavior remain open before calling the game fully release-ready. The next implementation pass in the queue is Space Unchained. Market data is optional visual input, not a real-time financial feed. Scoring and jump strength are unchanged; the 120 ms input buffer is an explicit control-feel assumption to review in human play.
