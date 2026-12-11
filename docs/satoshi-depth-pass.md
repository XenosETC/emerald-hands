# Satoshi System stale-tab protection

An older open simulation could overwrite another tab's later turns and purchases, including from its unload save. Two new real-controller regressions reproduced newer ledger data being replaced and unsaved local turns overwriting another accepted checkpoint.

The simulation now remembers its last accepted raw save. If a different saved checkpoint or reset is detected, the stale tab stops its actions and writes, retains its current in-memory state, and offers **Reload latest save**. It never guesses how to merge two deterministic market histories. The button warns that unsaved local turns are lost on reload, loads the latest ledger, and restores normal play. Explicit Reset Simulation clears the conflict baseline. Existing unreadable-save recovery and temporary play during blocked writes remain intact.

The recovery action shares the status row so it remains clickable within the bounded screen grid. An initial browser check caught the battlefield overlapping a separately inserted button; the row fix was then verified through actual clicks and reloads at both phone sizes. The shorter status message keeps the recovery action readable without consuming unnecessary battlefield space.

Files: `satoshi-system.js`, `.html`, `.css`, `scripts/satoshi-system.test.cjs`, `scripts/browser/satoshi-depth.spec.cjs`, and the reload fixture in `scripts/smoke.mjs`. Controller and style cache versions were bumped. No ledger formulas, market rules, build prices, rewards or save schema were changed. Existing art is sufficient.

## Core checks

All 11 focused controller tests passed. Root integration passed 621 tests plus the smoke check. The reload-continuation smoke fixture formerly ran two writers against one shared store, which now correctly triggers stale protection; it now compares independent copies of the same checkpoint while retaining the deterministic-state assertion. Dedicated tests separately cover competing tabs, blocked-write pending turns, another-tab reset, preserved saves and fresh reload.

## Browser checks

Six Chrome cases passed with clean exits: two actual two-page stale-purchase/reload sequences at 320×568 and 844×390, plus four existing bounded-screen gameplay checks at 320, 390, 844 and 1440px. The cross-tab cases earn the first 64 fictional sats, buy Relay Moon in another page, verify the older page cannot advance or overwrite that purchase, click the visible 44px reload control, and continue at tick nine with the ledger invariant intact. No page errors occurred. Portrait conflict/reload screenshot inspected.

Evidence remains local: `output/satoshi-conflict-before.log`, `output/satoshi-conflict-core.log`, `output/satoshi-depth-regression.log`, and the final shorter-message check in `output/satoshi-depth-final.log`.

## Limits and next step

This guards sequential stale-tab writes; localStorage still has no atomic compare-and-swap for truly simultaneous writes. A conflicting tab's unsaved turns are retained only until reload, rather than merged into a different history. These checks use desktop Chrome with phone viewports, not physical-device verification. Next useful check: complete Genesis Orbit on a phone while reopening the same simulation in a second tab.
