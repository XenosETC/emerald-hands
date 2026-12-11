# Rocket Simulator economy and mobile playtest

## Reproduced gameplay defect

Two already-open hangars could overwrite each other's progression. Starting with 180 shards, tab A bought Emerald Engine (90 shards, engine level 2). A stale tab B then bought Fuel Lattice from its old 180-shard wallet and wrote 105 shards with engine level 1, erasing A's purchase. Finishing a flight from a stale tab likewise replaced newer upgrades, banked salvage, run counts and records. Three controller regressions failed against the previous implementation before the correction.

## Change

The hangar now remembers the raw save and normalized snapshot it last accepted. Before spending, launching or banking a completed flight, it reads newer storage and bases the operation on that economy. Only this tab's still-unsaved salvage, completed-run count and improved best distance are carried forward. The upgrade price and affordability are checked after that refresh, and the UI rerenders if a formerly affordable button can no longer buy anything. The previous-save backup uses the accepted prior snapshot; successful writes advance that baseline so pending flight rewards are not added twice.

An active flight keeps its launch build through later purchases in another tab, including when its Hangar is opened or read again. It adopts the newer hangar at completion. Its magnet reward uses the build it actually flew. Writing a build save during an active flight is rejected. Existing malformed-save/reload recovery remains latched; a failed second read during refresh does not replace either the current in-memory economy or the stored original. Restore preserves the replaced raw save and cannot be silently refreshed back to the pre-restore economy. A reset in another tab does not resurrect old upgrades, run history or best distance.

Files: `etc-rocket-simulator.js`, `etc-rocket-simulator.html` (controller version 17), `scripts/rocket-simulator.test.cjs`, `scripts/browser/rocket-depth.spec.cjs`, and this note. Physics, upgrade prices, reward formulas, progression thresholds and save format retain their existing values. Existing rocket/sector art is sufficient; no new assets were needed.

## Controller checks

All **26** Rocket tests passed with a clean exit:

`node --test scripts/rocket-simulator.test.cjs`

Eight new regressions cover sequential purchases, completion onto newer progress, pending unsaved earnings and retry exactly once, stale prices/insufficient funds, frozen in-flight build, another-tab reset, restore after a newer purchase, and a read that becomes malformed during refresh. The existing checks cover fuel/heat/frame failure, 30/60/120Hz parity, earned-salvage campaign progression, blocked-write rollback, unreadable save protection and backup restoration. Evidence: `output/rocket-depth-core.log`.

## Native browser/mobile checks

All four Chrome browser cases reported passing assertions at **320×568** and **844×390** in touch-capable contexts:

- Two actual pages buy engine then fuel in sequence, preserving engine level 2 and leaving exactly 15 shards. Activating the older hangar's stale fuel button spends nothing, refreshes the wallet and disables the action. Restoring the previous 90-shard snapshot retains engine level 2, removes the later fuel purchase, reloads and preserves the replaced 15-shard raw save.
- A natural starter expedition runs while the other page buys an engine. Opening the flight's Hangar pauses distance and retains the original 103km/s build limit. After resuming, the actual fuel-exhaustion failure banks precisely the computed flight salvage onto the other tab's 90 shards and retains engine level 2. Earned salvage buys fuel; reload preserves both upgrades and balance; the next natural launch uses the new 141km/s engine limit and advances normally.

No seeded currency, distance, failures or flight rewards were used. Screenshots were inspected at both sizes: telemetry, rocket art, wallet and primary action fit; checked flows reported no page errors or document overflow. Evidence: `output/rocket-depth-pass/`. The browser runner stalled during teardown after printing all four passing results and was interrupted, so a clean browser-suite exit is not claimed. All owned runner sessions were stopped.

Repeat in PowerShell with an unused port:

```powershell
$env:ARCADE_BROWSER_TEST_CHANNEL='chrome'
$env:ARCADE_BROWSER_TEST_PORT='43612'
npx playwright test scripts/browser/rocket-depth.spec.cjs --output=output/rocket-depth-pass
```

## Assumptions, limits and next step

All four browser cases subsequently passed in the [final combined integration run](arcade-other-games-pass.md), which exited cleanly using a separately managed local server.

Assumption: a completed flight contributes its existing salvage/run/record delta, while upgrades and purchases already accepted from other hangars remain authoritative. This is protection against sequential stale-tab writes. `localStorage` does not provide an atomic transaction or compare-and-swap, and this change does not lock truly simultaneous cross-tab writes. It also does not provide account/cloud synchronization. Browser emulation is not physical-phone or human campaign-balance approval.

Next useful check: play repeated fuel/engine/frame tradeoffs on a physical phone while reopening the hangar between flights; consider an explicit browser lock only if truly simultaneous multi-tab play becomes a supported requirement.
