# Emerald Run chart-road fairness

## Reproduced defect

The course generator enforced horizontal spike spacing but ignored the chart's vertical rise. A valid market tape repeating `[20, 20.1, 20.2, 20.1]` placed an 84.65-unit spike at world x=760, immediately after a 170-unit rise. The normal jump reaches only about 136 units above its takeoff point. Controlled runs using the real controller, collision loop and jump leads from 80 through 440 units all crashed on that opening spike. Existing long-run fairness coverage used flat roads and missed this case.

## Change and scope

Before adding a spike, `hasJumpApproach` checks a bounded set of takeoffs against the actual terrain and existing triangle collision function at 310, 440 and 570 units/second. A candidate without a clearing trajectory at any sampled speed is omitted. The search uses existing normal/lunar launch velocity and gravity, preserves a jump's takeoff gravity across region boundaries, and resets lunar gravity on landing as the controller does. It does not change player movement, spike dimensions, power durations, scores or rewards.

The generator still reserves a rejected candidate's original horizontal gap and consumes exactly its original width/height RNG draws. Later candidates and emerald trails retain their coordinates and random sequence. On the hostile opening chart, three of five original spikes remain; only the two unsafe candidates disappear. The original first gold frog remains reachable. Same-road retries repeat the filtered layout and clear the previous power state.

Assumption: a chart should not add a spike that cannot be cleared with an ordinary unprotected jump. This is a bounded fairness filter, not a proof that every route is beatable at every intermediate speed, frame rate or prior airborne state. The search samples takeoff leads from .12 to .7 seconds in .02-second steps at 60Hz. It deliberately excludes protected boost speeds, where spike contact already smashes the obstacle. No new artwork is needed.

Files: `pepecoin-run.js`, its HTML script cache version (`jump-approach-5`), two new cases in `scripts/frame-clock.test.cjs`, and `scripts/browser/runner-depth.spec.cjs`. Roads and same-road retries are session-only; no stored course-version format is changed.

## Core checks

All 63 focused Emerald Run tests passed with a clean command exit:

`node --test --test-name-pattern='Emerald Run' scripts/frame-clock.test.cjs`

The two new regressions verify the hostile opening, gold reachability, deterministic retries, unchanged later RNG/emerald placement, and a smooth non-flat 180,000-unit course. That ordinary chart retains every spike compared with the unguarded generator, including lunar transitions and Grand Tour regions. The full frame-clock suite's prior 154 cases also passed before the two additions. Evidence: `output/runner-depth-focused.log`, `output/runner-depth-core.log`.

## Browser playtests and timing

Three Chrome test bodies passed at a 320×568 touch viewport. Actual clock/input/collision checks cover the formerly impossible chart opening, first gold pickup and active shield, same-road replay, a native Space jump over the retained flat-road opening spike, and a lethal missed jump on retry. Screenshots are under `output/runner-depth-pass/`; the native spike-clear image was visually inspected.

A separate final benchmark/parity case also passed. Chrome DevTools `Performance.getMetrics` measured **152.781ms combined task time** for guarded and unguarded cold starts plus 39 subsequent course extensions each, with 4× CPU throttling. This uses CDP task duration rather than the mocked page clock. It includes both paths and evaluation overhead, so it is an aggregate bound, not a per-frame or physical-phone latency claim. Timing attachment: `output/runner-depth-benchmark/`.

Playwright runners printed all passing case results but stalled during teardown and were interrupted. Clean browser-suite exits are not claimed. These are controlled browser/controller playtests rather than unassisted human long runs or physical-device verification. Next useful check: play a fresh market road and a lunar transition on an actual phone.
