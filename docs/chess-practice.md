# Pepe Chess practice room

Match options now links to a separate practice page at `pepe-chess/practice.html`. It reuses the twelve original transparent Pepe pieces and the vendored chess.js rules engine. The active match, opponent settings, no-takeback rules, PGN history and arcade economy remain separate.

Five authored positions teach a mate in one, a knight capture of an unguarded queen, a king escape from check, pawn promotion and kingside castling. Each exercise asks for one legal move and checks its stated objective with the engine. A legal move that does not achieve the objective explains that distinction and offers Retry. No move is presented as globally best unless the objective itself establishes the result. The promotion lesson accepts all four promotion choices; choosing a knight or bishop is not mislabeled as winning the game.

Hints live in a bounded native dialog and return keyboard focus to their trigger. Promotion has its own native choice dialog, including Cancel and Escape without moving the pawn. Standard square colors, coordinate labels, roving arrow-key focus and Enter/Space selection support board use. Screens fit 320×568, 844×390 and 1440×900 without document scrolling. The optional lesson title is visually condensed on the narrowest phone because the selector already names the current lesson.

The existing match's threat-note wording is also shorter: it retains the defended-piece and safe-move qualifications while leaving more room for the board on the smallest phone. The threat toggle, attack rings and review behavior are unchanged.

Completed IDs use independent versioned key `emerald-pepe-chess-practice-v1`. Unknown and duplicate IDs are filtered. Invalid/unsupported saves fall back safely, and blocked storage leaves completion available for the current visit with an explanatory message. Practice never writes `emerald-pepe-chess-match-v1` or shared rewards.

Sources: `practice.html`, `practice.css`, `practice-model.js`, `practice.js`, `practice.test.cjs`, plus the entry link/style in the existing match. Pure tests validate every position and a legal solution, distinguish check from mate, enforce check/castling restrictions, accept each promotion, verify both castling pieces, and prove storage isolation. Browser checks complete all five lessons at the three sizes, cancel promotion, exercise keyboard play, reload progress with the real match save unchanged, and handle storage failure. These lessons establish specific tactical patterns rather than broad strategy strength or physical-device touch quality.

Final evidence: five new model tests and three existing bot tests passed; all sixteen combined practice, PGN and threat-preview browser checks passed. Phone and landscape screenshots were inspected. The final browser log is `test-results/chess-practice-done.log`; core results are in `test-results/chess-practice-final-core.log`. No commit or push was performed.
