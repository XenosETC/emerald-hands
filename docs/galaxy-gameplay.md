# Galactic Heroes mission clarity and screen pass

The score-based Emerald Ace objective had a reproducible mismatch: at 70,000 points before wave five, the rank HUD showed Emerald Ace while the flight objective still treated the target as incomplete. The new browser regression failed before the change and now passes. The existing score/rank thresholds and rewards are unchanged.

The live flight now keeps a compact on-screen wave and next automatic weapon target beside **Bank flight**. Those thresholds reuse the same table used by the real upgrade function: Mk II at wave 2 or 5,000 points, Mk III at wave 3 or 16,000, and Mk IV at wave 4 or 36,000. This is guidance for existing automatic upgrades, not a new purchase system. Wingmen still come from pickups and last 30 seconds. The longer flight manual and best-record text remain in Game info.

Screenshot inspection caught the disabled “Flight in progress” header button forcing Menu onto an extra row on the smallest phone. The disabled control is now hidden during a flight; the live HUD and Bank flight remain visible. Result/retry restores the enabled launch button. No shared game-screen code, virtual-camera dimensions, enemy cadence, collisions, score formula, prices, save keys or assets changed.

An apparent idle-pause start concern was not reproduced: the shared runtime already blocks Space during pause. That native-input regression remains as coverage, rather than being claimed as a fixed defect.

Validation: `node --test scripts/galactic-heroes.test.cjs` passes all 14 existing controller tests. New `scripts/browser/galaxy-gameplay.spec.cjs` plus Galactic cases in `arcade-combat-polish.spec.cjs` check score-earned rank, paused idle controls, native held movement/auto-fire, real upgrade and wingmen collection paths, timer pause, banking once and clean retry at 320×568, 844×390 and 1440×900. Opening combat uses the native runtime; pickup/score fixtures isolate random outcomes for deterministic checks, not whole-run balance proof. Phone and landscape screenshots were inspected.

Final results: all 14 existing controller tests and seven browser checks passed. Evidence: `test-results/galaxy-goal-before.log`, `galaxy-gameplay-core.log` and `galaxy-gameplay-done.log`. No commit or push in this pass.
