# Soul World grounded Domain and mobile combat pass

## Reproduced gameplay issue

Kek Domain requires a planted grounded cast. Its readiness gate checked the floor coordinate but not vertical velocity. A jump and Domain input delivered between simulation ticks therefore started a cast at `y === GROUND` with `vy === -720`, spent 80 Spirit, started the 30-second cooldown, and carried the prayer into the air. Two controller regressions and a native phone-input regression reproduced the defect before the change.

Domain now requires zero vertical velocity as well as its existing floor/resource/recovery gates. The rejected input reports **Land first**, spends nothing and starts no cooldown. It becomes available after the actual landing. Action acceptance and readiness feedback use the same corrected core module; their import cache versions and the page controller reference were updated. No damage, timing, resource costs, reward amounts, progression rules or save format changed.

## Measured mobile issue

At 320×568, the guardian meter overlapped the HP HUD by approximately 775 px², the quest strip by 12,622 px², and the toast by 3,549 px². The cast meter also intersected the duplicate floating Domain action and Warp status. At 844×390 the cast meter sat directly over the guardian meter. A geometry regression reproduced the overlap.

Narrow portrait combat now puts a compact guardian meter below vitals and the toast beside them, temporarily removes static quest copy while a living foe is nearby, and gives the cast meter a small left-hand location clear of the actors. During a Domain cast, duplicate floating action/status readouts hide while the existing touch controls remain. Short landscape puts the cast meter in the clear left-hand space and hides only the redundant cast-time copy. Quest guidance and ordinary status return outside those conditions. The correction is Soul-only CSS and does not alter the scene's size or input routing.

Both final phone/short-landscape geometry cases measure **zero intersection** between guardian information and vitals, quest copy, toast or cast meter, and between the cast meter and duplicate action/status. Screenshots were inspected: main Crown, the active guardian, guardian HP, cast progress and touch actions remain visible.

## Exact files required

Existing tracked runtime files changed:

- `pepe-soul-world/core.js`
- `pepe-soul-world/ability-status.js`
- `pepe-soul-world/action-feedback.js`
- `pepe-soul-world/game.js`
- `pepe-soul-world/index.html`
- `pepe-soul-world/style.css`

New files required:

- `pepe-soul-world/tests/domain-grounding.test.mjs`
- `scripts/browser/soul-depth.spec.cjs`
- `docs/soul-depth-pass.md`

No old untracked documents, software renders, proof/packing tools or experimental assets are needed for this change. Existing runtime dependencies/assets are tracked. All prior unrelated work was preserved. Existing official Crown/Domain/guardian art is sufficient; no new assets were generated.

## Verification

All **267 Soul World tests passed** with a clean exit:

`node --test pepe-soul-world/tests/*.test.mjs`

The two added checks cover same-tick jump/Domain rejection, both velocity directions at the floor, zero resource/cooldown changes on rejection, matching action feedback, actual landing and a valid planted single-pulse cast. The existing suite exercises the full earned oath/Temple route, combat boundaries, guard, Warp, Wave, Rift, equipment, quests, reward receipts, shrine revival and checkpoint/timer behavior. Evidence: `output/soul-depth-core.log`. Parent integration adds the focused Domain/combat/save tests to root `npm test`.

Four final Chrome cases passed with a clean suite exit at **320×568** and **844×390**:

- Two actual touch-input guardian fights reproduce the same-tick input ordering, reject Domain without spending Spirit, then land and cast normally. The cast stays planted, removes exactly 100 guardian HP once and protects Crown. A real Kek Wave and deliberate sword cuts finish the surviving guardian. Walking collects the first Rime Fang reward; opening Inventory saves; reload retains victory, reward, fragments and remaining Domain cooldown without duplicate ground rewards.
- Two native cast/layout cases assert the measured HUD separation described above and capture screenshots.

The guardian scenarios explicitly start from a supplied legitimate late-game checkpoint (level-six progression, completed three-seal oath, Frozen guardian arena). No state is changed by the test after loading it; controls, simulation, damage, loot and saving run normally. This establishes the ability/guardian loop, not an earned three-seal browser campaign. A test-only read-only module probe makes local state observable and does not ship in production. The earned complete route remains controller-test evidence.

Browser evidence: `output/soul-depth-pass/` and `output/soul-depth-layout/`. An external local server avoids the previous runner teardown issue; all owned processes exited. Scoped whitespace checks passed. No page errors or horizontal document overflow occurred in the guardian scenarios. This is browser/touch emulation, not physical-device or human balance approval.

## Assumptions and next step

Assumption: **grounded** requires no pending upward/downward motion, matching the existing sword-guard gate. Invalid Domain input should explain landing without consuming resources. During nearby mobile combat, the active enemy/cast information takes priority over unchanged quest copy; progression itself remains available in the journal and returns to the HUD afterward.

Next useful check: physical-phone boss combat with rapid Jump/Domain input and a longer guard/Warp/Wave sequence, including a storage-warning layout and very short landscape sizes beyond the checked 844×390 viewport.
