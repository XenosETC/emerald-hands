# One More Launch held controls and mobile debrief

## Reproduced issues and changes

The original runtime stored boost and steering in single booleans/numbers. Releasing any steering pointer zeroed steering, even when another direction button was still held. Releasing one keyboard alias (A versus Left Arrow) or the touch boost button also canceled another held source. A real Chrome multi-touch regression reproduced a remaining steering hold being canceled before the fix.

`input.mjs` now owns independent keyboard and pointer sources. Releasing/canceling/lost capture removes only that source; duplicate lost-capture events cannot release a different finger. Opposing steering sources cancel to neutral, and releasing either restores the remaining direction. Boost remains active until every boost source releases. Pause, blur/visibility changes, explosion and new-flight setup clear every source. The existing movement, heat, fuel, prices and rewards are unchanged. Effective held states are reflected through `aria-pressed` on the three flight controls.

Visual inspection also reproduced fresh pad telemetry covering the recovered-flight report title at 320×568, with the report extending into the launch deck. Fuel/heat/pilot telemetry now hides only while the recovered-flight report is visible; it returns on launch. The original failure reason, altitude, reward and upgrade action stay in the report. The portrait report uses the available width; short landscape uses a compact two-column result with the payout and upgrade button visible together. Short-screen bounds keep the panel above the deck. A dedicated pre-fix debrief regression failed; both final layout cases pass. Existing art is sufficient; no generated assets were needed.

Files: `pepe-one-more-launch/input.mjs`, `input.test.mjs`, `main.mjs`, `index.html` (controller/style cache versions), `style.css`, `README.md`, `scripts/browser/one-more-launch-depth.spec.cjs`, and this note. Parent integration includes the new input tests in the root test command.

## Controller checks

All **20** focused tests passed cleanly:

```powershell
node --test pepe-one-more-launch/input.test.mjs pepe-one-more-launch/sim.test.mjs pepe-one-more-launch/worlds.test.mjs pepe-one-more-launch/presentation.test.mjs pepe-one-more-launch/realms.test.mjs pepe-one-more-launch/runtime.test.mjs
```

The three new tests cover independent pointers, duplicate releases, keyboard aliases, mixed keyboard/touch boost, opposing controls, unrelated releases and cleanup. Existing tests cover actual runtime countdown/flight/pause/recovery/settlement, one-time rewards, upgrades, frame rates, save validation, world joins, camera transforms and realm progression. Evidence: `output/one-more-launch-depth-core.log`. Scoped whitespace checks passed.

## Native browser gameplay and mobile checks

Four Chrome cases passed with **clean suite exits** at **320×568** and **844×390**. A read-only getter is appended to the served module by the test route so module-local input/flight state can be observed; it does not ship in production and never changes that state.

Two complete gameplay cases use actual keyboard and Chrome touch input dispatch plus the real RAF flight simulation. They verify that releasing one finger retains the other steering hold and produces actual horizontal drift, releasing A retains Left Arrow, and releasing touch boost retains held Space. Pause clears held sources and freezes altitude. Continued boosting then produces the actual heat failure and pays once. The ship returns/rebuilds; earned funds buy the existing $40 cooling upgrade; reload retains it; the next unboosted flight exhausts fuel, coasts, fails naturally, recovers and pays a second time. Final cash, upgrades and two completed flights match the persisted save. No currency, flight outcome or upgrade state was seeded. Each case ran for approximately 1.1 minutes of browser-runner time.

Two separate debrief cases naturally overheat and recover, then verify hidden reset telemetry, a report ending above the launch deck, the working report-to-hangar action and restored instruments on relaunch. Both passed in a clean 30.6-second combined run. After the final landscape compact-layout refinement, its case passed again with a clean 18-second suite exit. Portrait and short-landscape screenshots were inspected. The report's title/reason/reward/action remain visible together without telemetry overlap, controls remain reachable, and the full-flight checks found no document overflow or page errors.

Evidence is in `output/one-more-launch-depth-pass/`, `output/one-more-launch-depth-landscape/`, `output/one-more-launch-depth-layout/`, and `output/one-more-launch-depth-layout-landscape/` (final landscape composition). Local external-server/config helpers in `output/` avoid the earlier Playwright-owned server teardown hang; all owned processes exited. The standard browser spec can also run using the repository's normal Playwright configuration with installed Chrome and an unused port.

## Assumptions, limits and next step

Assumption: simultaneously holding opposing steering inputs should produce neutral steering; releasing either should immediately restore the still-held direction. Steering remains the game's existing horizontal banking/drift mechanic and does not change vertical flight or payouts. The debrief removes only newly reset pad instruments, while retaining the completed-flight result information.

These are automated native browser-input/touch-emulation checks, not physical-phone or human balance approval. Next useful check: a physical phone flight using separate steering and boost fingers, followed by scrolling the short-landscape report into the upgrade hangar.
