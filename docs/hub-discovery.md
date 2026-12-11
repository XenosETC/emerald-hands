# Hub discovery and favorite recovery

## Findings and changes

The hub already kept failed favorite writes alive in the current tab, but offered no direct way to save them after storage became available. Its only recovery was changing another star. A focused browser check reproduced the missing retry action before the change.

**Retry saving favorites** now appears only while star changes remain unsaved. It merges the temporary choices with the newest library state before writing, so another tab's recent visit or unrelated favorite is preserved. Successful retry hides the button, confirms device storage and moves keyboard focus to the Favorites control. Continued write failure leaves the choices and retry action available. It writes only the existing `emerald-library-v1` key.

Game cards now include Paradox and Checkers summary placeholders connected to the parent's read-only progress projection. They show actual journey stages or saved match counts. Cross-tab save removal or malformed match data updates the card text and removes unsupported Continue entries without clearing the search. A defensive branch clears a card's summary if its projection is absent; deletion of the previously supported saves already produced a truthful fresh-state summary and is not claimed as a newly reproduced defect.

Continue cards for the two games use existing marsh and Checkers cabinet artwork. Category/search/favorite behavior, machine art, marquee motion, companion pets and the shared economy are unchanged.

## Scope

- `arcade-library-ui.js`: explicit favorite retry, focus restoration, two summary placeholders and defensive projection reset.
- `mini-games.css`: extend the existing Pick a game button styles to the retry action, plus two Continue-art background selectors. Other layout styles are preserved.
- `scripts/browser/hub-discovery.spec.cjs`: six new discovery/recovery checks.
- Canonical progress summaries and homepage version bumps are owned by the parent implementation, not this UI module.

## Validation

All **10 combined browser checks passed**: six new checks plus the existing four hub/favorites checks. Coverage includes blocked storage then retry, merging another tab's favorite and recent history, empty-filter recovery at 320px and 1440px, keyboard focus after removing a filtered favorite, and live Paradox/Checkers save removal at both sizes. Existing temporary-star cross-tab behavior and Continue focus restoration still pass. Screenshots were inspected for the pending retry at 320×568 and the new Continue artwork at 1440×900. JavaScript syntax and scoped whitespace checks passed.

Evidence: `test-results/hub-discovery-before.log` reproduces the missing action; `test-results/hub-discovery-done.log` records the final 10 passing checks. Screenshots live under `test-results/hub-discovery-done/`. These are local-browser layout and state-recovery checks, not cloud synchronization or cross-device account support. No commit or push was performed.
