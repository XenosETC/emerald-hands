# Shard Rush live guidance

## Reproduced issue

The bounded game-screen adapter moves the detailed combo target and daily ghost pace into Game info. During a running sprint, those existing elements are inside a closed dialog: a player has to pause to read how many catches remain before the next combo or how their score compares with the ghost. The new browser regression failed against the original layout (`#comboTarget` was hidden). Evidence: `test-results/rush-gameplay-before.log`.

## Change

A compact guidance footer on the game screen now shows the current multiplier and clean catches needed for the next multiplier. Daily mode also mirrors the canonical ghost-pace text and ahead/behind color, including the hidden-ghost state. Classic mode shows only combo guidance. The footer reserves its own space beneath the stage, does not cover the collector or intercept dragging, and disappears when results open. The detailed guide remains available in Game info.

This is presentation only: drop planning, UTC course selection, fixed daily tick simulation, scoring formulas, pet bonuses, shared rewards, ghost recording/playback and save schemas are unchanged. The panel is not an every-catch live announcement, avoiding repeated screen-reader chatter; the existing final-sprint announcements retain their behavior.

During an active sprint, the disabled header Start button is hidden so Hub, Game info and Menu remain on the same navigation row at the smallest phone width. The primary overlay start/retry button and idle/result header action are unchanged. This recovers a header row for the playfield rather than squeezing Menu below the other controls.

Source changes: `shard-rush.js`, `shard-rush.html`, `shard-rush.css`. New regression: `scripts/browser/rush-gameplay.spec.cjs`.

## Verification

All 39 existing Shard Rush/controller, challenge and ghost unit tests passed. Five new Chromium checks passed on port 4292, covering 320×568, 844×390 and 1440×900 live guidance, ghost toggle and pause; a complete native 60-second daily run with keyboard and pointer input, final record and deterministic retry; and isolated native candle/FUD collisions confirming unchanged score values (520 points then a hazard reset to zero). The full daily run uses virtual browser time without setting score, elapsed time, course drops or completion state. The contact-feedback test explicitly places test drops in the normal collision path.

Screenshots were inspected for phone, desktop and short landscape guidance and a completed daily run. A final desktop review moved the cue out of the canvas overlay into its own footer, preserving the full collector. All five checks passed again with an explicit non-overlap assertion. Logs: `test-results/rush-gameplay-core.log` and `rush-gameplay-complete.log`; final screenshots are under `test-results/rush-gameplay-complete/`. The prior combined new/existing combat regression run passed 14 checks before the footer refinement. These checks establish controls, feedback and persistence, not human balance or physical-device quality. No commit or push was performed.
