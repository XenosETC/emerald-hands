# Arcade usability and recovery follow-up

Three agents improved hub filtering, Shard Rush art recovery, and Galactic Heroes reward reachability. Parent integration also fixes the daily hub card remaining on yesterday's UTC course when left open overnight. Existing working-tree changes were preserved; no commits or publishing were performed.

- [Hub filtering](arcade-hub-followup.md): Clear filters is available whenever any collection filter or sort is active, including when results still match.
- [Shard Rush](arcade-rush-followup.md): readable canvas fallbacks keep the collector, rewards and hazards visible while image assets load or fail.
- [Galactic Heroes](arcade-galaxy-followup.md): offscreen enemy drops spawn within the hero's reachable horizontal corridor.
- `arcade-daily-ui.js`: schedules the next UTC rollover, cancels background/page-exit timers, and refreshes on visibility restoration. Existing daily records remain untouched. Homepage script/style cache versions were updated.

Existing artwork is sufficient; these changes did not require generated bitmap assets. Assumptions: rewards should be reachable, missing artwork should not hide live collisions, and the hub should display the current daily course. Reward formulas, save formats and course generation retain their existing behavior.

## Core checks

`npm test` exited successfully: 593 tests passed (31 Poker, 545 main suite, 17 One More Launch), plus the smoke check. Evidence: `test-results/arcade-followup-core.log`. Focused changed-file whitespace checks passed.

## Browser checks

Installed Chrome reported passing assertions for 20 cases: 11 hub, two daily rollover, two missing-art, and five Galactic gameplay cases. Daily checks cover UTC midnight without reload and a simulated hidden-tab return while preserving the previous record. Galactic checks include combat, upgrades, pause, bank and retry at 320, 844 and 1440 pixels. These runners stalled during teardown after printing passing test results and were interrupted; clean browser-suite exits are not claimed. Default bundled Chromium launch attempts failed before test execution.

Browser emulation and deterministic controller checks do not establish physical-phone behavior or long-session balance. Next useful step: refresh localhost and play Shard Rush with a throttled connection and Galactic Heroes along both screen edges on a phone.
