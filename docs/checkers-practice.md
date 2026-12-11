# Checkers practice room

Open Match options in Pepe Checkers and choose **Practice five tactical lessons**, or open `pepe-checkers/training.html` directly. The existing Pepe portraits, board finish and rules engine are reused. This is a separate teaching surface; it never replaces or writes the active match, series, settings or shared arcade economy.

Five authored one-turn positions teach a mandatory jump, a multi-jump chain, crowning's turn boundary, a backward king capture, and choosing a landing that avoids an immediate recapture. Moves are checked by the real engine. A half-finished chain cannot solve a lesson, and a newly crowned man cannot continue backward in that same turn. The final lesson accepts the safe landing and explains the rejected recapture. It does not claim a globally winning strategy.

Feedback explains the result; Retry restores the lesson and Next advances explicitly. Hints open a bounded native dialog and return focus to their trigger. Coordinate labels and arrow/Enter/Space/Escape controls support keyboard play. The document fits phone, short landscape and desktop sizes; long optional hints do not shrink the board.

Completed lesson IDs use independent `pepe-checkers:practice-v1` storage. Unknown IDs, duplicate IDs, unsupported versions and broken JSON are filtered or reset safely. Failed storage writes keep completion for the current visit and show a clear message. No rewards or account requirements are introduced.

Source files: `pepe-checkers/training.{html,css,js,mjs}`, `training.test.mjs`, plus the entry link/style in the existing match. The five pure tests run with root `npm test`. Five browser checks play all five lessons at 320×568, 844×390 and 1440×900, test keyboard navigation and storage failure, and prove a real saved match stays byte-for-byte unchanged through completion and reload. Existing forced-jump, route-preview and Chess attack-preview regressions remain in the validation batch. These teaching fixtures do not prove full-match strategy strength or physical-device touch quality.
