# Shard Rush unavailable-art recovery

## What changed and why

The sprite renderer previously returned without drawing when the sprite sheet was still loading or failed. The timer and collisions continued, leaving an invisible collector, rewards and hazards. The existing dark stage and lane lines already support a missing background.

Shard Rush now draws temporary canvas shapes whenever the sprite sheet is unavailable: a rectangular VAULT collector, green diamond rewards labeled with their base points, and red triangular FUD/BOT hazards. Distinct shapes and labels preserve meaning beyond color. Existing sprite art takes over automatically as soon as it loads. The fallback honors the existing ghost transparency and does not change collision sizes, movement, scoring, course generation or saves. The script URL was bumped to `art-fallback-11`.

No generated bitmap assets were needed: existing artwork remains the intended presentation, and a code-drawn fallback works even when image delivery fails.

## Files

- `shard-rush.js`: fallback drawing for loading/unavailable sprites.
- `shard-rush.html`: script cache version.
- `scripts/shard-rush.test.cjs`: real renderer and scoring regression.
- `scripts/browser/rush-art-fallback.spec.cjs`: blocked image delivery, real pixel and collision checks at 390px and 1440px.

## Verification

All 40 focused Node tests passed:

`node --test scripts/shard-rush.test.cjs scripts/shard-rush-challenges.test.cjs scripts/shard-rush-ghost.test.cjs`

Both focused Chrome browser tests passed with PNG requests aborted. Tests verify opaque reward/hazard/collector pixels, exercise the native collision loop for a reward and a hazard, and check for page errors. Phone screenshot visually inspected. Screenshots are in `output/rush-fallback-browser/`. These are browser automation checks, not physical-device or human balance testing.

The browser runner remained open during server teardown after both cases printed `ok`; it was interrupted afterward, so the command did not finish with a clean process exit. The individual browser assertions passed twice.

To repeat in PowerShell (use an unused port):

```powershell
$env:ARCADE_BROWSER_TEST_PORT='43218'
$env:ARCADE_BROWSER_TEST_CHANNEL='chrome'
npx playwright test scripts/browser/rush-art-fallback.spec.cjs --output=output/rush-fallback-browser
```

## Assumptions and next step

Fallback point labels show base points, consistent with the existing field guide; the combo still determines actual awarded points. This keeps the game playable through asset failure, while the normal artwork remains preferable. Next useful check is a throttled network play session on a physical phone.
