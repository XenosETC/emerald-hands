# Poker table recovery

This pass fixes recovery behavior around private eight-seat tables without changing chips, blinds, turn timing, settlement, emotes or the process-local room server.

## Findings and changes

- A terminal `404` cleared a local reconnect token but left the current tab's session token. Both stores are now cleared for the unavailable current room, along with its in-memory token. Other rooms' saved identities are untouched.
- Temporary network failure disabled the seated controls and retried automatically, but exposed no immediate retry or direct return to setup. A compact recovery strip now offers **Retry connection** and **Return to table setup**. Stale decision controls stay hidden during recovery; the displayed table remains available as context. Returning to setup preserves reconnect credentials for the live table.
- Watch mode deliberately sends no seat token. Its terminal response handling previously shared the owner's local-token cleanup. Watching a forbidden private practice table can no longer erase the owning browser's saved identity. The real practice-table permission boundary remains enforced by the server.
- Unavailable invite links show the recovery action instead of a disabled join form. Normal restored connections hide recovery actions and restore the usual controls.

The existing per-room request/revision guards still discard responses from a table that the user has left. This adds no public room enumeration, spectator messaging or cross-device identity. Source changes are limited to `pepe-poker/table.js`, `index.html` and `screen.css`; the new browser regression is `scripts/browser/poker-lifecycle.spec.cjs`.

## Verification

Baseline Chromium checks reproduced the stale session token and absent retry action. The watch cleanup defect was identified in the shared terminal-error branch and is covered by a real forbidden-practice watch request. Expired-room UI is exercised using an intercepted `404`; temporary network failure uses aborted polling requests, followed by the real room response to verify restored identity.

Five lifecycle checks cover both token stores, direct setup, reconnect, watch privacy, and eight-seat recovery bounds at 320×568 and 844×390. Screenshots are inspected at those two dimensions. The existing full-table suite separately checks active eight-player decisions at four screen sizes. Combined testing also retains all four free emotes, folding/reconnect and bet draft polling behavior.

Run `node --test pepe-poker/holdem.test.mjs pepe-poker/rooms.test.mjs` for the 31 core checks. Run the lifecycle, tables, polish-batch and emotes specs with `ARCADE_BROWSER_TEST_PORT=4273` and a dedicated output directory. Logs: `test-results/poker-lifecycle-core.log` and `test-results/poker-lifecycle-final.log`.

Final result: all 31 core tests and all 16 combined browser checks passed; scoped whitespace checks passed. Both eight-seat recovery screenshots were inspected. No commit or push was performed.

Rooms still expire after twelve hours and disappear when the server restarts. The client recovery improvements do not provide durable hosting. Authoritative persistent room storage and restart recovery remain the next infrastructure task; a public lobby should follow that explicit hosting decision.
