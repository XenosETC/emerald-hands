# Paradox backtracking checkpoint continuity

## Reproduced gameplay defect

Safe-footing coordinates updated whenever Crown landed on a static island, but the saved island slot updated only when lighting an unlit lantern. Returning to an already-lit earlier island therefore paired its coordinates with a later island's slot. Reload restored the later island and clamped the old coordinates into it, teleporting the player forward rather than resuming their actual safe footing.

Two native Chrome regressions reproduced the mismatched save at 320×568 and 844×390: begin from the existing second-island checkpoint on Bellwind Crossing, jump and walk left onto the already-lit first island, then trigger the normal blur-save path. The old save retained slot 1 when the actual checkpoint was on island 0.

## Change

Every landing on a known static island now updates the checkpoint slot alongside its coordinates, including lit islands. Lantern light effects, first-light saving, collection saving and exit saving keep their existing behavior. Moving/realm platforms remain excluded from safe-footing checkpoints. The controller script version is bumped to `checkpoint-slot-3`.

Assumption: the saved safe-footing slot describes the player's current recovery island, rather than the furthest lantern previously visited. No currencies, gear prices, collection limits, stage unlocks, route layouts or save formats were changed. Planned chapters remain unavailable. Existing art is sufficient.

Files: `pepes-paradox.js`, `pepes-paradox.html`, `scripts/browser/paradox-continuation.spec.cjs`, and this note. No new runtime module or asset dependencies were introduced.

## Verification

All five existing campaign Node tests passed cleanly: `node --test paradox-campaign.test.cjs`. The root test command already includes this file.

All **12 focused Chrome browser cases passed with a clean exit in 34.5 seconds**. The two new phone/landscape regressions exercise real jump/walk controls, save on blur, reload into the same island and position, and preserve collected shards. Ten existing checks cover saved lantern restoration, falling/recovery, current-stage map selection, camp gear/focus and permanent savings, surge/Realm/pause agreement, bounded guidance/map layouts, and the actual marsh finale through signal, gate and camp.

The new two-case suite passed again cleanly after moving screenshots before pause and after resumed play. The 320px resumed-island screenshot was visually inspected: gameplay, stage guidance and all touch controls remain visible without document overflow. No page errors occurred. The test begins with a declared existing checkpoint; it does not claim the earlier chapter was earned in this run.

Evidence remains local: `output/paradox-continuation-before.log`, `output/paradox-continuation-core.log`, `output/paradox-continuation-regression.log`, `output/paradox-continuation-final.log`, and screenshots under `output/paradox-continuation-browser/`. External server helpers used port 43913 and exited normally. These are desktop Chrome viewport/native-input checks, not physical-phone or long-session balance approval. Next useful playtest: backtrack for missed collectibles on a physical phone, then return through the hub and resume.
