# Arcade continuity and reliable browser checks

Three agents improved real game review, completed-match recovery and campaign backtracking. Parent integration replaced the temporary local browser-server wrappers with a reusable npm runner, then verified the combined changes. Existing art was sufficient; no assets were generated.

| Area | Change | Files and evidence |
| --- | --- | --- |
| Chess | Replay status describes the displayed position instead of the live game's result. Final-ply replay keeps the history needed to recognize threefold draws. | [Replay review](chess-continuation-pass.md) |
| Checkers | Retry saving match recovers failed writes even after a completed game, without restarting or counting the win twice. The existing lease guard preserves another tab's newer journal. | [Match-save recovery](checkers-continuation-pass.md) |
| Paradox | Landing on an earlier lit island updates its known checkpoint slot as well as its coordinates, so reload no longer clamps the player into a later island. | [Backtracking checkpoint](paradox-continuation-pass.md) |
| Browser checks | `npm run test:browser` now owns the loopback HTTP server directly, forwards Playwright arguments/exit status, and closes that server on success or failure. The original dev CLI and direct Playwright configuration remain available. | `scripts/browser-check.mjs`, `scripts/dev-server.mjs`, `playwright.config.cjs`, [commands](../scripts/browser/README.md) |

## Core verification

Final `npm test` passed **736 tests** (32 Poker, 608 main, 20 One More Launch, 76 Feudalism), plus the 21-game smoke check. Four new runner checks use actual child processes and HTTP requests to verify success/failure propagation, released ports, occupied-port preservation, validation, and the original dev-server CLI. The fixture does not launch a browser, so the core command remains browser-free. Evidence: `output/arcade-continuation-core.log`.

## Browser verification

The standard npm command passed all **eight new game regressions in 11.7 seconds** with exit code 0: three Chess replay, three Checkers save-retry, and two Paradox backtracking/reload cases. A separate seven-case hub/pet run also passed cleanly through the new runner. Both use installed Chrome and automatic free-port selection. Evidence: `output/arcade-continuation-browser.log` and `output/browser-runner-live.log`.

Agents additionally passed broader clean suites: 16 Chess cases including PGN/bot/practice; eight Checkers cases including existing save/capture-route checks; and 12 Paradox cases including gear, surge/pause, map/checkpoint recovery and the native marsh finale. These overlap the new integration cases and are not added to its eight-case count. Phone screenshots were inspected in the agent workstreams.

## How to repeat

```powershell
npm test
$env:ARCADE_BROWSER_TEST_CHANNEL='chrome'
$env:ARCADE_BROWSER_TEST_PORT='0'
npm run test:browser -- scripts/browser/chess-continuation.spec.cjs scripts/browser/checkers-save-retry.spec.cjs scripts/browser/paradox-continuation.spec.cjs
```

The npm runner requires the pinned dependencies and a supported installed browser. Its default remains bundled Chromium; use the Chrome environment variable above only when Chrome is installed. Set a fixed test port if preferred. An occupied port fails without attaching to or killing the service already using it. Ignored `output/` helpers are no longer required for normal npm browser checks.

## Limits and next step

Game rules, reward formulas, save schemas and unfinished Paradox chapters are preserved. The fixes do not add cloud saves or account synchronization. Browser emulation does not establish physical-phone usability or human strategy/campaign balance. Next useful check: review a completed match on a phone, retry saving a finished Checkers result after storage recovery, and backtrack between Paradox lanterns before reopening the journey.
