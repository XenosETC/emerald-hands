# Space Unchained combat and phone playtest

## Main-gun cadence

The main gun discarded fractional frame time after every volley. A reproduced ten-second native simulation fired **50 volleys at 30 FPS, 55 at 60 FPS, and 58 at 120 FPS**, reducing automatic firepower on slower devices. Its cooldown now retains the fractional remainder. Existing wave-dependent intervals and the 0.09-second interval floor remain unchanged. The frame loop still clamps delivered simulation steps and fires at most once per update, so there is no unbounded catch-up loop.

The cadence regression exercises the production update, moving projectiles and enemy collision paths at 30/60/120 FPS. Volley counts differ by at most one and damage to an isolated surviving target differs by at most one two-shot volley. Additional coverage checks the existing faster wave-seven interval, expired shots causing no damage, and a retry clearing the old remainder and producing exactly one opening volley. Existing support-bolt kill/scoring checks still pass.

## Phone playfield recovery

Visual inspection of the initial 320×568 playtest found a second issue: legacy narrow-screen column layout interpreted shared 100px action-button flex bases as heights. Three roughly 100px buttons consumed most of the screen, collapsing the playfield into a narrow strip and causing the mission objective to overlap HUD readouts.

Space-specific CSS now keeps Burst, Repair and Finish in one compact horizontal row with targets at least 44px high. The decorative wingman image is hidden only at narrow phone widths, leaving space for upgrade status and Recruit. The final screenshot shows the full-width game art, all five HUD readouts and the separate mission objective. Shared layout code and other games were not edited.

Before screenshots remain in `output/space-depth-pass/`; after screenshots are in `output/space-depth-pass-final/` and the final checked run in `output/space-depth-pass-verified/`. The 320px before/after and short-landscape screenshots were visually inspected. Browser checks require a 280px-wide/150px-high actual canvas, a 240px-high stage at 320×568, compact controls, all four flight/upgrade actions inside the viewport with 44px targets, and no HUD/objective intersection.

## Core checks

Eight focused Space tests pass with a clean exit. The combined frame-clock/Space run also passed 163 tests before the final additional gun reset/lifetime regression was added; parent integration runs the complete suite after all agent changes. Syntax and scoped whitespace checks passed.

## Browser playtests

Three installed-Chrome cases exercise 320×568, 844×390 and 1440×900. Each uses actual browser touch input through the production pointer capture/steering handlers, then runs twelve seconds of native auto-fire, enemies, kills, scoring and survival. Deterministic resource fixtures then isolate real Wingman/Burst/Repair purchases, verify their exact costs and capped shield repair, pause for two seconds with unchanged gun/ability timers, resume support fire, bank the flight, and retry with cleared upgrades/resources and full shield.

The initial, post-layout and final agent three-case runs reported all assertions passing. The final cases include explicit 44px target and HUD/objective overlap assertions. Those agent runners stalled during teardown and were interrupted. All three cases subsequently passed in the [final combined integration run](arcade-other-games-pass.md), which exited cleanly using a separately managed local server. All agent-owned runners were stopped afterward.

These are automated browser play sequences and deterministic frame-rate/combat checks, not physical-phone or human balance testing. The assumptions are that existing firing intervals should apply equally across frame rates and that the game art must remain usable alongside touch actions. No new artwork, reward formulas, save formats, or shared-wallet logic were introduced. Files: `pepe-space-unchained.js`, `.css`, `.html`, `scripts/space-unchained.test.cjs`, and `scripts/browser/space-depth.spec.cjs`.

Next useful check: a longer physical-phone flight through several vault nodes, including sustained movement and ability use under actual device frame-rate drops.
