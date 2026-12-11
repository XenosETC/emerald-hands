# Emerald Run: world discovery and loading recovery

## Reproduced problem

A transient Time & Space background request failure left the previous Singularity Throne sky visible for the rest of that region. The failed image stayed in the cache permanently, while the HUD announced Time & Space without explaining the old scenery. The browser reproduction deliberately failed only the first request; the old loader never issued a second request and the expected recovery timed out after 7.5 seconds. Evidence: `test-results/runner-discovery-before.log`.

## Changes

The world loader now makes at most three requests per world per run. Failed images retry after two and then four seconds of running simulation time. Pause freezes the backoff; retrying the road resets it. The existing image cache remains bounded at four retained entries. Late or permanently unavailable art retains a readable previous sky and does not interrupt jumping or progression. Loading, ready and unavailable status are exposed to the HUD.

Grand Tour titles now include the world count, such as `GRAND TOUR 9/12 · TIME & SPACE`. The next-landmark line names the upcoming world and its distance, rather than showing an unnamed countdown. While art is arriving or has exhausted its retries, that line truthfully identifies the sky still being shown.

The Game info gallery highlights the current Tour region, includes its position among the twelve worlds and labels each preview's distance from the start of the Grand Tour. Native preview controls still pause the run and return focus through the existing dialog. Previewing does not skip gameplay, unlock anything or create a new save. Artwork, terrain, collision rules, power timers, pickup intervals, scoring, economy and independent saves are unchanged.

## Verification

Run the focused core suite with `node --test --test-name-pattern="Emerald Run" scripts/frame-clock.test.cjs`. All 60 focused tests passed.

Run `scripts/browser/runner-discovery.spec.cjs` and `scripts/browser/emerald-run-world-tour.spec.cjs` with a unique `ARCADE_BROWSER_TEST_PORT` and output folder. These cover one failed request recovering, a permanently failed image capped at three requests, paused backoff, continuing jumps, all twelve real backgrounds, retry/reset, named next region and gallery context at 320×568, 844×390 and 1440×900. New gallery checks use reduced-motion mode. The ten combined checks passed; screenshots are under `test-results/runner-discovery`, with the final log `test-results/runner-discovery.log`.

Region loading checks use distance fixtures to exercise native rendering and controls. They establish recovery, layout and interaction behavior, not full-run difficulty or physical-device performance. No commit or push is included in this pass.
