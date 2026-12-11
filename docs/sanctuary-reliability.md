# Sanctuary shop continuity

This pass fixes a reproduced keyboard-focus failure and makes the sanctuary shop easier to use without changing ownership, prices, care rules, pet assists, save formats or the shared ledger. No art or movement rules are replaced.

## Reproduced issue

Purchasing a habitat rebuilt its shop card and disabled the newly equipped button. The old focused button disappeared, so keyboard focus moved to the Shop tab instead of staying on the chosen habitat. The baseline browser regression failed at that exact expectation. Asynchronous purchase rendering also temporarily disables supply and decoration actions; these now restore focus by the original action's stable data key.

Equipped habitats remain keyboard-focusable with `aria-disabled="true"`. Their handler rejects another activation, so pressing Enter again cannot charge or re-equip them. Invalid saves and transactions in progress still use real disabled controls. The existing store/place behavior for owned decorations and supplies is unchanged.

## Shop improvements

A pinned inventory strip shows the authoritative shard, shoot and stick balances while the panel scrolls. Counts retain full accessible values and compact very large balances using the existing formatter. Habitats, Decorations and Supplies shortcuts scroll to each section and focus its first available action. The content stays inside the existing bounded dialog; Done and Escape preserve prior pause state and return focus to the original toolbar button.

Short-landscape shop cards and supplies use compact side-by-side art and text, so the selected purchase, item name and price remain fully visible beneath the pinned strip. This was a screenshot finding after the first run: all controls were technically reachable, but the tall supply artwork initially pushed the labels below the short panel. The final screenshot and geometry assertions cover the corrected layout.

## Verification

Four new browser tests cover habitat keyboard purchase/repeated activation, retained decoration/supply focus, inventory updates, shortcuts, pause restoration, reload persistence and bounded layouts at 320×568, 844×390 and 1440×900. Thirteen existing sanctuary checks also passed, including corrupt-save recovery, all eleven resident selection, natural movement without motion save writes, pause/reduced motion, and crowded residents staying clear of each other and all three furnishings at three viewport sizes.

The first combined run passed all seventeen tests. The final four focused checks passed after the short-landscape card adjustment. Screenshots at 320px and 844px were inspected. JavaScript syntax and scoped whitespace checks passed. Evidence: `test-results/sanctuary-reliability-before.log`, `sanctuary-reliability.log` and `sanctuary-reliability-final.log`.

Changed files: `etc-pets.js`, `etc-pets.css`, `etc-pets.html`, `scripts/browser/sanctuary-reliability.spec.cjs`, and this document. Movement collision testing establishes the current browser layout and presentation footprints, not a full physical simulation or physical-device proof. No commit or push was performed.
