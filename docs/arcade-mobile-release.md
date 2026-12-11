# Arcade mobile playtest and release

This integration includes the accumulated tracked arcade changes and their new practice modules, tests, documentation and Tower concept artwork. Three agents additionally reproduced and fixed specific usability defects in real browser game flows. Existing artwork was sufficient; no new generated assets were required in this pass.

| Area | Result |
| --- | --- |
| Emerald Run | Start Run now fits the initial 320×568 overlay without scrolling. Touch checks cover jumping, a controlled native collision, results and same-road retry. [Details](runner-current-playtest.md) |
| Tower Defense | Selling restores focus to the emptied pad, allowing immediate rebuilding. Checks cover exact refund/build costs, touch pad activation and keyboard confirmation. [Details](tower-current-playtest.md) |
| Checkers | Show hint opens directly on tactical advice and returns focus to Hint when dismissed. A real opening move and bot reply precede the phone checks. [Details](strategy-current-playtest.md) |
| Arcade pet | Existing two-axis mouse/finger dragging and arrow-key positioning are included and verified. The homepage cache version now loads the current controls, and the drag tooltip's invalid text byte was corrected. |

The pet stays inside the viewport, pauses wandering while dragged, and waits 15 seconds before wandering again. Its position is temporary to the page; dragging does not rewrite pet inventory or care saves. Some focused game screens intentionally omit the roaming companion. Refresh the homepage to use the current version.

Earlier changes included in this integration cover [reliability and Checkers practice](arcade-reliability-practice.md), [hub continuity, Chess practice and Pets](arcade-ecosystem-pass.md), [gameplay guidance and runner pacing](arcade-gameplay-pass.md), and [filtering, missing-art recovery, reachable loot and UTC daily rollover](arcade-followup-pass.md).

## Core checks

`npm test` exited successfully: 593 tests passed (31 Poker, 545 main, 17 One More Launch), plus the 21-game smoke check. The smoke check passed again after the final pet tooltip/cache adjustment. Evidence remains local in `output/arcade-final-core.log`. The agents also ran focused Runner, Tower and Checkers controller/engine suites successfully. Staged whitespace and file-size/credential-pattern checks accompany the commit.

## Browser playtests

Two parent Chrome runs reported all 73 test cases passing their assertions (27 gameplay/campaign/recovery cases and 46 practice/ecosystem/Pets/table cases). Agent runs additionally reported passing results for two Runner phone/landscape flows, eight Tower cases, a three-case touch rerun, and six Checkers advice/capture-route cases. Parent evidence: `output/arcade-current-browser.log` and `output/arcade-final-browser.log`; agent evidence paths are in the linked notes.

Playwright stalled during server teardown after printing the passing case results, and those commands were interrupted. Clean browser-suite exits are therefore not claimed. This is desktop Chrome automation with touch/viewport emulation, controlled fixtures and native game updates; physical-device quality, unassisted campaign difficulty and long-session balance remain unverified.

## Commit scope

The user requested source/assets/docs and explicitly excluded generated builds and archives. `.gitignore` now keeps local QA output, release snapshots, native build caches, Python bytecode and Blender backups local. Separate untracked native/Blender projects, standalone experiments and asset-catalog work are outside this shipped arcade integration and remain local. No files were deleted. All tracked arcade modifications and the new modules they depend on are included.

## Next useful check

On a physical phone, refresh the homepage, drag the pet with a finger, start Emerald Run without scrolling, sell/rebuild a Tower, and request a Checkers hint after a few turns. Continue a longer run to assess comfort and balance beyond these regression checks.
