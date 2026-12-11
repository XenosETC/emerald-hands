# Emerald Run mobile start and touch playtest

## Change

The initial feature-list paragraph pushed Start Run partly outside the overlay at 320×568. A live Chrome measurement placed the button bottom at 490px against an overlay bottom at 473px, with 445px of scroll content in a 383px overlay. Players had to scroll the introduction before the whole start control was visible.

The opening paragraph now gives the immediate action, danger, reward and combo goal in a short introduction. The full existing mechanics remain available in Game info, including power-ups, Act Two and Grand Tour details. Result text and game rules are unchanged. Existing art is sufficient.

## Files touched

- `pepecoin-run.html`: concise initial instruction copy.
- `scripts/browser/runner-mobile-start.spec.cjs`: portrait and landscape touch playtests.
- This note.

## Verification

All 154 tests in `node --test scripts/frame-clock.test.cjs` passed with a clean exit. Evidence: `output/runner-current-core.log`.

Both Chrome browser test bodies reported `ok` at 320×568 and 844×390. The checks verify the complete Start Run control is inside the initial overlay without scrolling, tap the real start and jump controls, wait for the native landing, inject a nearby spike for the native collision path, inspect results, retry the same seeded road and tap the canvas to jump again. No page errors or document overflow were observed. Portrait ready screenshot was visually inspected. Screenshots live under `output/runner-current-playtest/`.

The Playwright process stalled during teardown after both passing case reports and was interrupted; no clean browser-suite exit is claimed. These are emulated touch viewports and a controlled spike collision, not physical-device verification or an unassisted long-run balance test.

## Next step

Try a fresh run on a small physical phone and confirm the introduction, start button and jump control remain comfortable with browser controls visible.
