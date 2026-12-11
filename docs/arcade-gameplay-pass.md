# Arcade gameplay clarity and pacing pass

Three agent workstreams improve Tower Defense, Shard Rush and Galactic Heroes. Player feedback also reduces recurring Cosmic Disco encounters in Emerald Run. Existing uncommitted ecosystem and reliability changes are preserved; this pass does not commit or push.

| Game | Change | Detail |
| --- | --- | --- |
| Emerald Run | Gold/disco statues recur every 16,800 route units instead of 8,400; first encounter remains 1,600 | `pepecoin-route.js`, `scripts/frame-clock.test.cjs`, [pickup cadence](emerald-run-frontier.md) |
| Tower Defense | Escape and explicit cancellation restore focus; confirming placement returns focus to its pad; small-phone header leaves a larger battlefield | [Tower planning](tower-gameplay.md) |
| Shard Rush | Compact live combo and daily ghost guidance sits outside the canvas, where it cannot hide the collector | [Sprint guidance](rush-gameplay.md) |
| Galactic Heroes | Score-earned Emerald Ace is recognized before wave five; live wave/next-auto-weapon guidance and compact flight navigation | [Flight feedback](galaxy-gameplay.md) |

## Disco tuning

The first gold statue remains at 1,600. Repeats now appear at 18,400, 35,200, 52,000 and so on, halving the recurring encounter frequency. Crown and emerald statue schedules retain their existing first appearances and 16,800-unit periods. Power durations, protection, speed caps, routes, scoring formulas, reward rules and save formats remain unchanged. The course generator keeps its normal pickup clearances and seeded retry semantics. This is a player-requested pacing adjustment, not a new reward system or an established balance result.

## Regression maintenance

The older Paradox keyboard/touch regression still searched for the pre-campaign “Begin the Pursuit” label. A baseline run reproduced that failure. It now activates the stable primary start control, whose label legitimately varies with a new journey, resumed lantern or base. Native Space behavior on sound, Dash and the playfield passed afterward; no production Paradox change was needed.

## Verification

Root `npm test` passed all **590 tests** (31 Poker, 542 main suites, 17 One More Launch), including the new cadence fixture. All 61 focused Runner tests passed. Agent checks exercise an actual first Tower wave and checkpoint reload, a complete native 60-second Daily Vault with deterministic retry, and native Galactic combat/upgrade/bank flows. Phone and short-landscape screenshots were inspected. The entire browser suite is recorded separately in `test-results/arcade-complete-browser.log`; core evidence is `test-results/arcade-gameplay-core.log`.

These checks establish gameplay sequences, layout and persistence, not full fifty-wave Tower balance, long-run Disco satisfaction or physical-device quality. The current build should be refreshed on localhost before judging the new statue cadence. Longer-session player feedback remains the next useful pacing check.
