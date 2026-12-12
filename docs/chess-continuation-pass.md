# Chess replay position feedback

The historical board used the selected move's position, but the main status still described the live game. A real Fool's Mate reproduced the mismatch: selecting Start showed the untouched starting board while announcing **Checkmate. Black wins.** The new phone regression failed against that behavior before the fix.

The status now describes the displayed position and explicitly prefixes historical views with **Review**. Stepping through replay updates whose turn it is, check and terminal outcomes. Return to live restores the live status. At the final ply, replay uses the live rule history rather than a FEN-only reconstruction so a threefold-repetition draw remains recognized. Earlier historical positions retain their existing FEN reconstruction; this arcade ends play as soon as its draw rules apply, so a prior position cannot already be a completed repetition draw followed by accepted moves.

Live match completion, PGN result, legal moves, bot scheduling, takeback policy and saving remain governed by the live game. The new native-play checks confirm replay never changes the stored moves. Existing artwork is sufficient.

Files: `pepe-chess/game.js`, its script cache version in `pepe-chess/index.html`, `scripts/browser/chess-continuation.spec.cjs`, and this note. No new root Node test entry or runtime dependency is required.

## Core checks

All **8** existing bot/practice Node tests passed with a clean exit:

`node --test pepe-chess/beginner-bot.test.cjs pepe-chess/practice.test.cjs`

Changed-file whitespace checks passed. Evidence: `output/chess-continuation-core.log`.

## Native browser and mobile checks

All **16 Chrome browser cases passed cleanly in 15.2 seconds**. Three new regressions play an actual Fool's Mate at 320×568 and 844×390, review the opening and every subsequent turn/result, return to the live mate and verify the save is byte-identical. A native knight repetition reaches a real threefold draw, then verifies historical start feedback, final-ply draw feedback and unchanged live/save state.

The other thirteen cases cover existing PGN export/import/reload, invalid/custom-start/cancelled imports, delayed import races, beginner bot and no-takeback settings, completed PGNs, all five practice lessons at phone/landscape/desktop sizes, keyboard play, promotion cancellation and blocked practice writes. No page errors or document overflow occurred in the new phone cases. The 320px replay screenshot was visually inspected: turn feedback, full board and replay controls remain visible.

Evidence: `output/chess-replay-before.log` reproduces the wrong live checkmate status; `output/chess-continuation-final.log` records the final 16 passes. Screenshots are under `output/chess-continuation-final-browser/`. The locally generated external-server runner avoids the Windows Playwright-owned-server teardown stall; it exited with code 0 and stopped its server. These helpers and artifacts remain ignored local output.

## Limits and next step

These are desktop Chrome native-input/viewport checks, not physical-device or human strategy-strength verification. This change makes review feedback accurate; it does not alter chess rules or the bot policy. Next useful check: review a longer completed game on a phone and compare threat rings, check feedback and material at historical moves.
