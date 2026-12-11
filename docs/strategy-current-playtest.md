# Checkers mobile tactical advice playtest

## What changed

After playing an opening move against Kekbot, **Show hint** opened Match options at the top of its settings and move history. The requested advice appeared after those sections, outside the viewport at both 320×568 and 844×390. A corrected browser regression reproduced that failure at both sizes before the fix.

The hint action now brings its advice panel to the top of the dialog, resets the dialog scroll, and focuses the advice heading. Closing returns focus to the Hint button. Capture-route previews keep their existing dedicated opening behavior. No generated artwork is needed for this issue.

Files: `pepe-checkers/screen.js`, its script cache version in `pepe-checkers/index.html`, and `scripts/browser/checkers-hint-mobile.spec.cjs`.

## Verification

- 22 Checkers engine/practice Node tests passed with a clean exit.
- All six focused Chrome browser test bodies reported `ok`: two new hint checks at 320×568/844×390 and four existing capture-route checks including 1440×900. The new checks play a real opening move, wait for Kekbot, open/read/dismiss advice, verify suggested landing visibility and unchanged saved match, and hide the hint afterward.
- The portrait phone screenshot was visually inspected: advice is immediately visible above settings and the Done control remains reachable. Screenshots are under `output/strategy-current-playtest/`.
- JavaScript syntax and scoped whitespace checks passed.

The Playwright runner stalled during teardown after all six passing results and was interrupted; a clean browser-suite exit is not claimed. An initial test setup used local two-player mode, where hints are intentionally unavailable; that setup was corrected to Kekbot before establishing the actual offscreen-advice defect. Default game rules, hints, scores, saves and artwork remain unchanged.

These are automated desktop Chrome checks with phone-sized viewports, not physical-device or human playtesting. Next useful check: play a complete Kekbot match and use hints after rotating a phone.
