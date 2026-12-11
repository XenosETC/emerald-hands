# KONTRA combat, pause and failure recovery

## Reproduced defects and fixes

**Paused attacks spent finite ammunition after resume.** Both keyboard combat keys and touch buttons could add a grenade command to the pending-input set while the game was paused. Resuming through the Pause button did not clear that set. Native browser regressions reproduced a paused BOMB tap and a paused C key press each leaving three grenades during pause, then unexpectedly spending one immediately after resume.

Combat key and touch-pointer input now enters the controller only while the mission is playing. Touch pointers also require the primary mouse/touch button. Pause-button resume clears any stale input as a second safeguard. Start, retry, mission selection and optional-route controls keep their existing behavior. An intentional grenade press after resume still spends exactly one grenade.

**Terminal frames could consume pickups and restore armor to a dead operative.** The engine processed pickups after projectile damage. A health capsule overlapping the player on a lethal-hit tick therefore produced `mode: dead` with two armor, awarded pickup score, and consumed the capsule. Weapon pickups could similarly change equipment after death. The new controller regression reproduced the health inconsistency before the fix.

Pickup processing now requires the mission to remain in its playing state. A lethal frame leaves armor at zero, preserves the uncollected H/S/P pickup and keeps score/equipment unchanged. Assumption: an operative already declared dead cannot collect equipment or be revived by a later operation in that same tick. Normal live pickup healing, weapon unlocks, checkpoint snapshots and retries retain their existing rules.

Files changed: `kontra-kek-wars/game.js`, `engine.js`, `engine.test.cjs`, `index.html` (script cache versions `paused-input-2` and `terminal-2`), and `scripts/browser/kontra-depth.spec.cjs`. No artwork or progression data needed changing.

## Core verification

All **49 tests passed** with a clean exit:

`node --test kontra-kek-wars/engine.test.cjs kontra-kek-wars/reactor-surge.test.cjs kontra-kek-wars/jade-rift.test.cjs`

The new regression covers all three pickup types on a lethal frame. Existing coverage verifies actual mission-one, Stormforge and Jade Rift completions with normal health/input rules, boss phases, checkpoint rollback, optional Reactor Surge rewards, weapon carryover, jump buffering, projectile sweeps and damage protection. These are deterministic engine runs, not human campaign-balance verdicts.

Evidence: `output/kontra-depth-before-core.log`, `output/kontra-depth-core.log`. Scoped whitespace checks passed.

## Native browser playtests

All **six Chrome tests passed with a clean suite exit** in 18.2 seconds at a 390×844 touch viewport:

- Paused touch and keyboard grenade commands do not replay after resume; a deliberate subsequent grenade press works.
- Real multi-touch movement and firing defeat enemies, earn and equip the SPREAD capsule, then exercise Jump, Dash and a single grenade throw.
- An idle operative dies from normal enemy fire; the actual Redeploy action restores a fresh playable mission with full armor/ammunition and zero score.
- Stormforge and Jade Rift deploy through their native mission choices and support real movement/fire opening combat with enemy kills.

The earned-SPREAD screenshot was visually inspected. The test checks the portrait page has no document overflow. Browser runs use an externally managed dev server and disable Playwright's own `webServer` option, avoiding the earlier teardown hang. Local repeat command: `node output/run-kontra-depth.cjs` (runner/config remain verification artifacts under `output/`). Evidence: `output/kontra-depth-before-browser.log`, `output/kontra-depth-browser.log`, and screenshots under `output/kontra-depth-pass/`.

The phone checks emulate touch input in desktop Chrome. They do not establish physical-device performance or full human campaign balance. The existing portrait presentation keeps the wide battlefield letterboxed; a dedicated portrait camera/HUD redesign would be separate work. Next useful check: a complete campaign and optional Reactor Surge route on a physical phone.
