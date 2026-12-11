# Tower Defense planning and phone-screen pass

Two browser regressions failed before the fix: Escape was ignored when a planning button had focus, and cancelling a preview hid the focused control without returning focus to the battlefield. The global shortcut filter rejected buttons before it processed Escape.

Escape now cancels an active placement preview or tower move from toolbar controls, while paused dialogs and typing fields retain their own Escape behavior. The explicit cancel buttons use the same guarded action. Cancelling spends no shards and returns focus to the relevant pad. Confirming a previewed build returns focus to the newly occupied pad after the inspector opens. Placement costs, movement, upgrades, refunds, map geometry, combat and checkpoint format are unchanged.

Screenshot review at 320×568 also found the navigation occupying two rows, leaving the actual battlefield about 141px wide. A Tower-only CSS override arranges its five existing navigation controls in a single 44px row. This reclaims roughly 52px of vertical space, allowing the letterboxed map to be more than 210px wide. Labels remain visible, and all existing menus/actions stay available. No shared strategy adapter was changed.

Files: `pepe-tower-defense.js`, `pepe-tower-defense.css`, and stylesheet/controller version references in `pepe-tower-defense.html`. New browser coverage is `scripts/browser/tower-gameplay.spec.cjs`.

Validation: 23 existing Tower/command frame-clock tests passed. Nine combined browser checks passed: placement/move cancellation at 320×568, 844×390 and 1440×900, explicit preview cancellation, a real first-wave battle with pause and build-checkpoint reload, and four existing Tower screen checks. The wave test sends all twelve actual enemies, verifies defeats plus breaches account for the wave, and resumes wave two with placed towers intact. Phone and landscape screenshots were inspected. Scoped whitespace checks passed.

Evidence: `test-results/tower-gameplay-before.log`, `tower-gameplay-core.log`, and `tower-gameplay-final.log`. The baseline contains the two reproduced failures. These checks establish interactions, first-wave combat and geometry rather than full fifty-wave balance or physical-device touch quality. No commit or push was performed.
