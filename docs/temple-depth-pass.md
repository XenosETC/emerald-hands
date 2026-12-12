# Temple Run audio, pause and native swipe playtest

## Reproduced gameplay failures

**Optional sound could interrupt gameplay.** `tone()` constructed/resumed the audio context and created sound nodes without guarding failure. The controller calls it from run start, jumps, pickups, shield saves, corners and milestones. A blocked audio constructor threw directly from the Sound button. A device failure on a later pickup could throw out of the animation callback before it scheduled its next frame, freezing the run.

The new audio-controller script failed against the previous source. It now verifies blocked construction, a rejected resume promise, and a device failure on the first pickup after two successful start tones. All continue without uncaught errors; normal missed-bridge collision and retry still resolve.

Sound construction/node operations are now guarded, rejected resume promises are handled, and a synchronous sound failure returns the button to Sound off. The player can try enabling sound again later. Movement, collision, rewards and records do not depend on audio succeeding.

**Fast touch gestures could leave Pause taps ineffective.** On the actual WebGL renderer, repeated native touch tests delivered `pointerdown`, `touchstart`, `pointerup` and `touchend` to Pause immediately after a swipe, but Chromium suppressed the compatibility `click`. The previous click-only handler left the runner moving; waiting for pause eventually reached a real collision. An event trace separated this from delayed state polling or a missing hit target.

Pause now responds immediately to a primary pointer press, matching the existing game-control buttons. Its subsequent pointer click is ignored, while keyboard and assistive clicks still toggle once. Secondary/non-primary presses do not pause. The mobile target measured 30×40 pixels before the change; it now has a 44×44-pixel minimum.

## Files and dependencies

Modified: `pepe-temple-run/game.js`, `style.css`, `index.html` (script/style cache versions), and `button-input-test.cjs`.

New: `pepe-temple-run/audio-resilience-test.cjs`, `scripts/browser/temple-depth.spec.cjs`, and this note. No new runtime asset or module dependencies were introduced. Existing tracked WebGL character/track assets and 2D fallback artwork were sufficient; the directory's unrelated untracked experiments/captures are unnecessary for these changes.

Assumptions: audio remains optional, and a deliberate Pause press should stop a run immediately. Route seeds, obstacle schedules, collision rules, action durations, turn windows, chapter thresholds, currency and save formats retain their existing behavior.

## Core checks

All **14 CJS verification scripts** in `pepe-temple-run/*test.cjs` passed with clean exits after the final fixes. Evidence: `output/temple-depth-core.log`; the original audio failure is in `output/temple-depth-before-core.log`.

The added audio script covers blocked construction, rejected resume and device loss during pickup. Expanded button-input coverage checks primary-only Pause, immediate pause without a click, pointer-click deduplication, pointer resume, and keyboard/assistive single toggles.

Useful focused repeat commands:

```powershell
node pepe-temple-run/audio-resilience-test.cjs
node pepe-temple-run/button-input-test.cjs
node pepe-temple-run/flow-test.cjs
node pepe-temple-run/swipe-guard-test.cjs
node pepe-temple-run/turns-test.cjs
```

The existing flow script executes 6,000 real-controller frames through maximum speed, jumps, slides, mandatory corners, chapters and corruption while checking route fairness. Swipe tests exercise actual registered capture/cancel handlers in a VM. Turn tests cover 40 corners, including early, wrong and missed inputs. These are deterministic checks, not human balance verdicts.

## Native browser checks

Both Chrome tests passed with a **clean suite exit in 19.8 seconds**:

- **390×844, forced 2D fallback and unavailable audio:** actual touch swipes clear the jump and slide lessons, dodge later obstacles, turn the first corner, reach over 600m in the Sunken Sanctum and collect jade. Stopping input produces natural defeat; retry resets the run and corner count, and the best survives reload. No gameplay state was patched to grant progress.
- **320×568, default WebGL renderer:** the test requires the real track to report loaded and the graphics selector to remain enabled. Actual swipes change lane, jump and slide. The enlarged Pause target works immediately after swipes; native Enter and Space resume/pause correctly. The document fits without overflow and no page errors occur.

The WebGL paused-view and 2D Sanctum screenshots were visually inspected. Evidence: `output/temple-depth-browser.log` and screenshots under `output/temple-depth-pass/`. The local runner `node output/run-temple-depth.cjs` uses an externally managed server with Playwright's own `webServer` disabled, so shutdown completed normally.

These checks emulate touch in desktop Chrome. The long controlled swipe route used the shipped 2D fallback; the default WebGL test is a shorter native-input/rendering check. Physical-phone performance, extended WebGL runs and human turn difficulty remain open. Next useful step: play a longer WebGL run on an actual phone while changing audio output or enabling a low-power mode.
