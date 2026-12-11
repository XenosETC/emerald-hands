# Pet animation repair and deeper gameplay pass

The reported pet issue happened during dragging. Pickup stopped walking and left only a barely visible idle stretch. The pet now visibly bobs/tilts while carried, reacts on release, and returns to idle and later wandering. A reproduced stuck carry on window blur is also fixed. Mouse, finger, cancellation, keyboard positioning, reduced motion and save preservation are covered in [pet animation checks](arcade-pet-carry.md). Existing artwork is reused.

Three agents then investigated actual gameplay rather than only screen layout:

| Game | Improvement | Evidence |
| --- | --- | --- |
| Emerald Run | A bounded native-physics approach check omits spikes made impossible by abrupt chart rises. Candidate spacing and random draws are preserved so safe remaining hazards and emerald trails keep their seeded placement. | [Terrain fairness](runner-depth-pass.md) |
| Poker | River practice decisions compare showdown share against call cost, fixing category-only overbet calls caused by shared-board strength. Only the bot's own cards and public board are used. | [River policy and complete hands](poker-depth-pass.md) |
| Tower Defense | The inspector shows the actual selected foe, HP and current armored direct-hit preview; Thornkeeper reports owned traps and charges. | [Targeting and five-wave mobile play](tower-depth-pass.md) |

## Core verification

Final `npm test` exited successfully: **598 tests passed** (32 Poker, 549 main, 17 One More Launch), plus the 21-game smoke check. It includes the new river decisions, Tower preview/combat comparisons, and steep/smooth chart generation regressions. Evidence stays local in `output/arcade-deep-final-core.log`.

## Gameplay and mobile verification

The pet checks verify changing computed transforms while held, release and cancelled poses, and idle-to-walking recovery. Tower's touch-capable phone portrait and short-landscape checks each clear five actual waves using only earned funds, retain 100 relic HP, reload and resume wave six with the correct balance. Poker completes two practice showdowns with reload and a four-seat hand with privacy, stale-action and chip-conservation checks. Runner's focused cases exercise the real jump/collision/retry loop and compare longer seeded layouts; details and performance limits are in its note.

Browser commands reported passing case assertions but stalled during server teardown and were interrupted. Clean browser-suite exits and physical-phone verification are not claimed. Local screenshots were inspected. Generated QA captures/builds/archives remain excluded from the commit as previously requested.

## Assumptions and next step

Runner's guard is a bounded sampling check, not a mathematical guarantee over all speeds and inputs. Poker assumes uniformly random unknown opponent holdings and uses an explicitly documented 65% modest value-raise heuristic; earlier-street play is preserved. Tower damage previews describe the current direct hit, excluding splash/chains/Nova and future target changes. The next useful check is a physical-phone session carrying the pet, playing a steep Runner road, switching Tower target modes against armor, and testing the bot with tight river betting ranges.
