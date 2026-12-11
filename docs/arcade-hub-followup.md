# Hub filter recovery follow-up

The collection previously offered a full reset only when no games matched. With matching results, a player had to undo category, search, favorites, touch and sort separately. A **Clear filters** button now appears alongside collection controls whenever any of those settings differs from the default.

Both this action and the existing empty-state **Show all games** action use the same reset function. Clearing restores the full collection and featured order, then focuses Search games. It preserves unrelated URL parameters, the current anchor, saved favorites and play history. The button disappears again when the defaults are restored. It uses the existing control styling with a 44-pixel minimum height; no new bitmap art is needed.

Files: `arcade-library-ui.js`, two selectors in `mini-games.css`, and the new `scripts/browser/hub-filter-reset.spec.cjs`. Existing working-tree changes were preserved. Parent integration owns homepage cache-version updates.

Validation: all 11 focused Playwright test bodies reported `ok` in installed Chrome: the two new reset checks at 320 and 1440 pixels, six discovery/recovery checks and three existing hub checks. The runner remained alive after the last test during teardown, so a clean process exit was not observed. The new checks exercise a matching collection with every filter active, keyboard activation/focus, saved favorite preservation, unrelated query preservation, no horizontal overflow, and subsequent category-reset use. JavaScript syntax and scoped whitespace checks passed.

Command: `ARCADE_BROWSER_TEST_CHANNEL=chrome ARCADE_BROWSER_TEST_PORT=4283 npx playwright test scripts/browser/hub-filter-reset.spec.cjs scripts/browser/hub-discovery.spec.cjs scripts/browser/hub.spec.cjs --output=test-results/hub-followup-chrome` (set environment variables with the syntax for your shell).

The default bundled Chromium was unavailable, so its initial launch attempts did not execute test bodies. The successful run uses desktop Chrome with emulated viewport sizes, not physical phone verification. No commits or publishing were performed.
