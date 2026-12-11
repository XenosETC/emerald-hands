# Pepe Wars terminal rewards and mobile siege playtest

## Terminal combat rewards

When a unit kill and a fatal base hit occurred in the same update, the base hit ended the game before the normal casualty cleanup. This froze and saved the final score without the already-earned kill reward. Separate victory and defeat controller fixtures reproduced the missing 18 flight shards and 324 score from a killed crawler before the fix.

`endGame` now cleans up already-dead units before freezing and recording the outcome. Existing kill rewards, base damage, score formulas, win bonus, mining and training costs remain unchanged. Tests verify both terminal outcomes, their shared Arcade best-score records, and repeated cleanup/end calls paying the reward only once.

## Mobile touch targets

The landscape recruit cards measured 40px high at 844×390 despite enough command-panel space. A focused browser check failed the 44px target assertion before the CSS correction. A Wars-only short-landscape rule raises recruit cards to 44px; stance controls retain their existing 44px targets. Game script and stylesheet cache versions are bumped.

## Core checks

All **16 focused Pepe Wars frame-clock tests passed** with a clean exit. Coverage includes mining/costs, partial deposits, depletion reassignment, 30/60/120 FPS mining cadence, Hold/Defend movement, miners continuing their work under defensive stances, three earned-income victory policies, a battle reaching the brute tier, native unattended defeat/retry, and the two new same-frame reward regressions. Syntax and scoped whitespace checks passed.

Command: `node --test --test-name-pattern='Pepe Wars' scripts/frame-clock.test.cjs`.

## Browser playtests

At **320×568** and **844×390**, automated Chrome players train two miners from the normal 120 starting shards, verify actual finite-deposit harvesting, switch Defend → Hold → Attack, then buy fighters only when the live economy can afford them. Each complete campaign runs native AI, mining, movement, targeting, combat, payouts and outcome handling through victory, then verifies retry resets both bases and starting funds. Both initial campaigns passed; portrait and landscape midbattle screenshots were visually inspected.

Two deterministic browser terminal fixtures isolate the same-frame kill/base event and verify the actual saved Arcade score for victory and defeat. These fixtures instrument the production closure only in the browser test response; there is no production debug interface. Their initial setup used the wrong profile field and included a fraction of native passive income before the fixture. Correcting the test to read `best.pepeWars.score` and normalize the fixture's starting resources produced a clean two-case pass.

The final combined run passed **all four browser cases with a clean exit** in 1.5 minutes: both full campaigns and both terminal fixtures, with recruit/stance touch targets at least 44px and within the viewport. It uses an independently managed local server and stops that server on completion. The final landscape screenshot was also visually inspected. Run `node output/run-wars-depth.cjs --output=output/wars-depth-pass-final` to repeat. Evidence screenshots are in `output/wars-depth-pass/` and `output/wars-depth-pass-final/`; the pre-fix target assertion is under `output/wars-depth-touch-before/`.

## Scope and limits

Files: `pepe-wars.js`, `pepe-wars.css`, `pepe-wars.html`, `scripts/frame-clock.test.cjs`, `scripts/browser/wars-depth.spec.cjs`, and the local browser runner/config under `output/`. No new artwork is needed. No commit or push was performed by this agent.

The economy policies and browser play sequences are automated, not human balance or physical-phone verification. The compact 320px battlefield remains small alongside the complete training panel; all commands and base meters are visible. Next useful check: a human phone session that uses the mage and transitions between stances under pressure, followed by a longer deliberate defeat run.
