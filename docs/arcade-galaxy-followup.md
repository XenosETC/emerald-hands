# Galactic Heroes reachable loot

## What changed

Pickup drops now clamp their horizontal spawn position to the hero's existing movement corridor (70–1,210 in the 1,280-wide playfield). Fighters retain horizontal drift during their descent and can die outside that corridor. Previously their loot inherited the offscreen position and could remain impossible to collect. Rewards now fall at the nearest reachable edge; ordinary in-bounds drops retain their original position.

The flight page script version is bumped so a refresh loads this correction. Existing artwork already covers all three pickups, so this fix needs no generated assets.

## Verification

`node --test scripts/galactic-heroes.test.cjs` passes **16 tests**. The new edge-drop regression failed against the old production code, then passed after the fix. It exercises fighter destruction, the real random-drop path, collection at both edges, and score preservation. A second check verifies in-bounds wingmen drops and their cooldowns remain intact. Scoped `git diff --check` passes.

An attempted five-case Playwright regression run failed immediately at launch in the default browser configuration. A Chrome-channel retry did not produce a result before its command stopped responding; browser coverage is not claimed for this pass. Existing checks cover the production controller in a deterministic DOM/canvas harness, not human playtesting.

## Scope and assumptions

Assumption: a dropped reward should be physically collectable. This adjusts placement only; drop probabilities, cooldowns, score, enemy movement, collision rules and save formats retain their existing behavior. Files: `emerald-galactic-heroes.js`, `emerald-galactic-heroes.html`, `scripts/galactic-heroes.test.cjs`, and this note. Existing uncommitted changes were preserved. No commit or push was performed.

## Next step

Refresh Galactic Heroes and test a long flight along both edges. Re-run `npx playwright test scripts/browser/galaxy-gameplay.spec.cjs` with a functioning browser installation before claiming browser/device verification.
