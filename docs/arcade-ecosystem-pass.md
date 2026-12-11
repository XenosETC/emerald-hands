# Arcade ecosystem continuity and practice

This pass adds player-facing continuity across the hub, tabletop games and Pets sanctuary. It builds on the previous uncommitted reliability/practice work and preserves that work. No commit or push is included.

| Area | Change | Detail |
| --- | --- | --- |
| Continue playing | Paradox lanterns/camps and Checkers turns/forced chains appear on the hub with existing-art banners and accurate next actions | `arcade-progress.mjs`, `scripts/arcade-progress.test.mjs`, `scripts/browser/ecosystem-progress.spec.cjs` |
| Favorites | A direct Retry saving favorites action preserves temporary stars while merging the newest favorites and recent history from other tabs | [Hub discovery](hub-discovery.md) |
| Chess | Five legal practice lessons: mate, knight capture, escaping check, promotion and castling; separate progress and bounded hint/promotion dialogs | [Chess practice](chess-practice.md) |
| Pets sanctuary | Pinned authoritative balances, shop shortcuts, preserved keyboard focus after purchases, and compact short-landscape supply cards | [Sanctuary reliability](sanctuary-reliability.md) |

The hub projects native saves without changing them. Paradox uses its canonical campaign normalization and trail advice; Checkers validates and replays its journal with the existing rules engine. Finished matches offer review, a partial jump chain identifies its required piece, and the second Paradox base offers finishing the current chapter rather than promising an unfinished next realm. Planned Paradox worlds remain disabled. The progress reader touches only its published game keys and the existing protected Temple Run record; it does not read Poker seat credentials, practice progress, or shared currency.

The Chess and Checkers cabinet descriptions advertise their practice lessons, reached from Match options. The new Chess practice save is independent from the real match and other games. Existing PGN, bot, no-takeback, threat-preview and Checkers practice interactions are retained. A shorter, still-qualified Chess threat caption fixes excess wrapping that had reduced the smallest phone board.

## Playtest

1. With a Paradox lantern or Checkers match saved, open the homepage's Continue playing shelf. Follow the card and check the native game resumes at the indicated state.
2. In Chess, choose Match options → Practice five tactical lessons. Test all four promotion choices, cancel a promotion, and return to your untouched saved match.
3. In ETC Pets, open the shop, use its section shortcuts and purchase/equip an item. Check visible balances and keyboard focus, then close the shop and watch residents wander.
4. If favorite storage fails, pending stars remain usable in the tab. Retry saving favorites after storage is available; another tab's unrelated favorite or recent game must remain intact.

## Verification and limits

Root `npm test` passed the 21-game smoke check and all **589 tests** (31 Poker, 541 main suites, 17 One More Launch). The combined **54 browser checks passed** in 1.7 minutes. They include new hub continuity tests, all new Chess lessons, existing PGN/threat/Checkers practice checks, sanctuary shop and all eleven resident collision/pause/reload tests. Scoped whitespace checks passed. Evidence: `test-results/arcade-ecosystem-core.log`, `arcade-ecosystem-browser.log` and the game-specific logs linked in the detail documents.

Browser save fixtures and authored lessons establish state, interaction and layout behavior; they do not establish full-game strategic strength or physical-device quality. The hub supports explicit game-specific summaries rather than claiming universal/cloud save support. Shared rewards, prices, roster ownership and movement rules are unchanged. Existing saves remain local to their browser. Durable Poker hosting and later Paradox chapters remain separate future work.
