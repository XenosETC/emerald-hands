# Unstable Launch held-key recovery

A real browser reproduction showed that holding Enter on the focused reactor button triggered repeated native clicks: the initial press launched, then key repeat locked the flight and could launch another. The primary button now prevents repeated Enter/Space defaults while retaining normal native activation. A fresh press still locks or launches, and held Space activates once on release.

This changes input handling only. Crash seeds, price progression, score formulas, records and rewards are preserved. Existing art is sufficient. Files: `etc-unstable-launch.js`, its HTML script version, and `scripts/browser/unstable-input-depth.spec.cjs`.

## Verification

All six Unstable Launch controller tests passed with a clean exit. Five Chrome cases reported passing assertions: the new native held-key flow plus existing launch, lock, info pause, natural crash and replay sequences at 320×568, 390×844, 844×390 and 1440×900. A final focused rerun adds explicit repeated Space keydown coverage and verifies exactly one release activation.

Evidence remains local: `output/unstable-input-before.log`, `output/unstable-input-final.log`, and `output/unstable-repeat-final.log`. Those early browser commands stalled during server teardown after their results and were interrupted. All five cases subsequently passed in the [final combined integration run](arcade-other-games-pass.md), which exited cleanly with a separately managed local server. Phone viewports are emulated in desktop Chrome. The next useful physical-device check is a keyboard-equipped tablet plus a short touch flight at portrait and landscape sizes.
