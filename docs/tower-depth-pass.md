# Tower Defense targeting and five-wave mobile pass

## What changed and why

The selected defender inspector now shows the living foe chosen by its actual First / Strong / Last / Close rule, that foe's remaining HP, and the direct health damage a hit would remove at the current armor/debuff state. This makes target selection and armor support visible during combat, especially on small screens where the selected tower's shot can be difficult to follow. A tower without a living target reports that explicitly. Thornkeeper reports its own active road patches and total remaining charges instead of pretending to select a direct-fire target.

The preview uses the same armor calculation as direct combat. Ballista piercing and the Alchemist's coating-before-hit order are included; damage is capped at the target's current HP. Splash, chains and Nova are excluded, with that scope explained in the readout title. Pause holds the preview and adds a paused label. At a build break it returns to a neutral message. This is read-only tactical information: no prices, rewards, damage values, targeting rules, debuff durations, save formats or enemy progression were changed.

The readout is ordinary text, with no live region or status role; rapidly changing enemy HP does not create screen-reader announcements every frame. Its text node changes only when the displayed content changes. Existing art is sufficient; no assets were generated. Files: `pepe-tower-defense.js`, `pepe-tower-defense.html` (including controller version), `scripts/tower-visual-art.test.cjs`, `scripts/browser/tower-depth.spec.cjs`, and this note.

## Controller verification

All **99** Tower visual/mechanics tests passed with a clean exit:

`node --test scripts/tower-visual-art.test.cjs`

The two added regressions compare the displayed hit against real combat for all eight direct-fire defender types, including existing acid, shield armor and Ballista piercing. They also verify all four target modes, dead-target exclusion, remaining-health caps, pause, trap ownership/charges, build-break reset, and no mutation of game state or storage while reading the preview. Full evidence: `output/tower-depth-core.log`.

## Mobile gameplay verification

Two native browser interaction sequences passed their assertions at **320×568** and **844×390** in installed Chrome with a touch-capable context. Each starts with the real 180 shards, taps two defenders onto pads, enables 2× speed, and plays all five actual waves. Further defenders and power upgrades are bought only with actual earned shards at build breaks. No currency, enemy health, wave number or checkpoints are seeded. Each run observes a real target, pauses and verifies its HP/readout hold, resumes combat, clears wave five, then reloads the saved build and resumes wave six with the same shard balance. Both retained **100 relic HP**. Each completed in approximately 45–48 seconds of browser-runner time.

Portrait and short-landscape screenshots were inspected. The new readout is legible, the battlefield dimensions remain intact, the inspector stays scrollable, and no horizontal document overflow or page errors occurred. Evidence: `output/tower-depth-pass/` (live combat and resumed-wave screenshots). The Playwright runner stalled during teardown after printing both passing case results and was interrupted; a clean browser-suite exit is not claimed.

Repeat (PowerShell, unused port required):

```powershell
$env:ARCADE_BROWSER_TEST_CHANNEL='chrome'
$env:ARCADE_BROWSER_TEST_PORT='43512'
npx playwright test scripts/browser/tower-depth.spec.cjs --output=output/tower-depth-pass
```

## Assumptions and next step

Assumption: showing the currently chosen foe and current direct-hit value helps players decide when to switch target priority and where armor support matters. The value is a current-state preview; target HP/debuffs can change before the next shot. Existing strongest-acid refresh behavior was reviewed and preserved because it is explicitly authored in `pepe-alchemist-design.md`.

These are automated browser/touch emulation and controller checks, not physical-device or human balance approval. Next useful playtest: use the readout during the first shieldbearer and major-boss encounters to assess whether First/Strong switching is understandable without the field guide.
