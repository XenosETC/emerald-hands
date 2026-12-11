# Relic Rumble combat timing and mobile playtest

## Reproduced combat defect

Relic Rumble advanced the timer, attack windows and recovery using elapsed seconds but moved fighters, applied gravity and processed knockback only once per rendered frame. A phone rendering 30 frames per second therefore had different movement, jump arcs and hit opportunities from a faster device. The 60-FPS render gate's floating-point boundary could also skip simulation updates.

A new real-controller regression failed before the fix: over the same .3 seconds, a moving fighter finished at x=239.928 at 30Hz versus x=260.302 at 60Hz. The discrepancy was not an intentional character or movement statistic.

## What changed

The loop now advances combat in fixed 1/60-second ticks before deciding whether to draw. This preserves the existing per-tick movement, gravity, friction, damage and knockback tuning. A 30Hz frame performs two combat ticks, a 20Hz frame performs three, and a faster frame keeps input until the next tick. Each pressed action is consumed once by the existing update routine.

The existing 50ms frame clamp bounds catch-up to three ticks after a stall. Paused callbacks do not advance combat; the pause event clears partial accumulated time. Starting a new fight also clears the accumulator. Rendering remains capped at 60Hz independently. The HTML script cache version is `combat-clock-2`.

Assumption: existing 60Hz combat tuning is the intended baseline. No fighter statistics, match rewards, tournament structure, unlocks or save formats were changed. The bounded catch-up policy means sustained rates below 20Hz can still slow the simulation; this change does not claim to make an arbitrarily overloaded device maintain real-time combat. Existing artwork is sufficient.

Files: `pepe-relic-rumble.js`, `pepe-relic-rumble.html`, `scripts/relic-rumble.test.cjs`, `scripts/browser/relic-depth.spec.cjs`, and this note.

## Core verification

All **14 controller tests passed** with a clean exit:

`node --test scripts/relic-rumble.test.cjs`

Five added regressions cover matching travel, jump position/velocity and round time at 20/30/60/120Hz; native punch damage (10 once), knockback and recovery at those rates; sub-tick input retention; bounded catch-up; fresh-fight accumulator reset; pause/resume; and matching round/domain-intro timing. Existing tests still cover draws, replay, three-bout tournament completion, CPU losses, touch/keyboard coexistence and blocked audio.

Evidence: `output/relic-depth-before.log` records the reproduced failure; `output/relic-depth-core.log` records the passing suite. Scoped whitespace checks passed.

## Browser playtests

Both Chrome cases reported passing assertions at **320×568** and **844×390** with touch enabled. They use native tournament setup and actual multi-touch events: hold movement while pressing Punch, verify the rival takes damage, release controls, pause and resume without a position/timer jump, hold Charge, and tap Jump. They also check all seven touch buttons are at least 44×44 pixels, no page errors occur, and the document does not overflow. The portrait combat screenshot was visually inspected. Screenshots: `output/relic-depth-pass/`.

The agent Playwright runner stalled during teardown after both passing test reports and was interrupted. Both cases subsequently passed in the [final combined integration run](arcade-other-games-pass.md), which exited cleanly. These are browser emulation and deterministic controller checks, not physical-phone verification or human combat-balance testing. Next useful check: a complete tournament on a phone with a low-power mode enabled.
