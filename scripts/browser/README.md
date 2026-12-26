# Arcade browser regression tests

Install the pinned dependencies and Chromium, then run the suite from the repository root.

```sh
npm ci
npx playwright install chromium
npm run test:browser
```

On Linux CI, use `npx playwright install --with-deps chromium` if the runner needs browser system libraries. The npm command owns a loopback-only arcade HTTP server directly, starts Playwright, preserves its exit code, and closes the server on success or failure. This avoids the shell process-tree teardown stall observed on Windows. The default port is 4187; set `ARCADE_BROWSER_TEST_PORT` to another port, or `0` to select a free port. An occupied port fails without reusing or stopping its existing service. Each test has fresh browser storage. The suite does not use the open localhost arcade or a production service.

Run a single test file with `npm run test:browser -- scripts/browser/tabletop.spec.cjs`. To use an already installed Google Chrome instead of downloading the bundled browser, set `ARCADE_BROWSER_TEST_CHANNEL=chrome` for the test command.

Direct `npx playwright test` remains available with the original Playwright-managed server. The npm runner sets `ARCADE_BROWSER_TEST_EXTERNAL_SERVER=1` internally so the root config uses its owned server; do not set that flag for a direct command unless a test server is already running. Temporary configs and ignored output helpers are no longer needed for the standard npm command.

`npm test` still runs the browser-free smoke and simulation tests. The browser suite checks the interaction regressions in Chromium, including emulated phone viewports. Physical-device testing remains separate.

The Arcade checks workflow runs both suites for pull requests targeting `master` and for pushes to `master`. Its browser tests use the same dedicated loopback server.

### Visual review

Run `node scripts/audit-arcade-art.mjs` from the repository root with the same browser channel setting. Open `output/arcade-art/review/index.html` locally to compare every cabinet and the hub at 390×844, 844×390 and 1366×768. The script checks the local image and model requests seen on those opening screens against exact paths in the Git index. Stage intended new art before running it. The report also flags failed responses, broken image elements and page errors. The gallery stays out of Git.

Inspect the screenshots for placement, legibility and art quality. For in-game checks, run `npm run test:browser -- scripts/browser/rush-art-fallback scripts/browser/sanctuary scripts/browser/action-art scripts/browser/poker-practice-layout`.

### Passport seasons

Run `npm run test:browser -- scripts/browser/season-runs scripts/browser/passport-season scripts/browser/boss-trophies scripts/browser/pet-styles` to check all six game finish hooks, UTC rollover, cross-tab updates, existing boss wins, wardrobe training, mobile interaction and PNG export. The game tests drive timed runs. The collection tests also use local fixtures to inspect later unlocks. The monthly goals, evolution thresholds and trophy ranks are provisional until tested with players.
