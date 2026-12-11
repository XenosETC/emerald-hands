# Paradox encounter and journey reliability pass

## Reproduced defects

Two browser regressions failed before the change. Selecting the current stage on the journey map restarted it from the beginning and discarded its collected checkpoint items. Purchasing gear rebuilt the shop, removed the focused purchase button and left keyboard focus outside the chosen item.

The current map node now resumes an active run at its live position with its current items and realm. Selecting the saved current node before starting retains the saved lantern instead of clearing it. Other stages still use the existing replay/start behavior. The map marks the current step and labels a saved lantern as Resume.

Equipped items stay focusable with `aria-disabled`, their click handler prevents another purchase, and shop refresh returns focus to the equipped item. A visible live purchase message names the gear and remaining journey balance. Prices and upgrade effects are unchanged.

## Encounter readability

Each of the eight implemented trails has specific journey advice. A compact on-stage guide shows that advice, nearby sentinel windup/charge guidance, or the blight crossing's quiet/warning/active phase. The warning uses the same phase function as damage and canvas drawing; it tells both keyboard and touch players to use Realm. Echo protection is explicitly shown. Caption updates occur when the message changes, without announcing a timer every frame. The guide stays outside the primary player area and does not expand the document.

Sentinels formerly switched their sine-wave frequency when charging, which jumped their position at the phase boundary. They now patrol continuously, hold still for their existing 0.6-second amber windup, lock a lunge toward the player, then move out and back continuously over the existing 0.9-second charge. Contact bounds, dash dispersal duration, stage routes, player physics and injury protection remain unchanged. This is a small enemy-behavior change; longer human difficulty testing remains useful.

The future Cinder Crown and Moonlit Citadel levels remain planned and disabled. No new art, currency, economy, save version or reward policy is introduced.

## Files and checks

Sources: `paradox-campaign.js`, `paradox-campaign-ui.js`, `pepes-paradox.js/html/css`. Pure tests are in `paradox-campaign.test.cjs`; browser regressions are in `scripts/browser/paradox-depth.spec.cjs`.

Use `node --test paradox-campaign.test.cjs`, `node --test --test-name-pattern=Paradox scripts/frame-clock.test.cjs`, and the browser specs `paradox-depth.spec.cjs` plus `paradox-campaign.spec.cjs`. Browser checks include real held-control play through the complete marsh finale into Lantern Refuge, actual ravine recovery, all existing checkpoint-waygate paths, camp purchases/reload, surge/Echo interaction and 320×568 / 844×390 / 1440×900 screen bounds. Checkpoint fixtures and controlled browser time establish interaction behavior rather than whole-campaign balance or physical-device quality.

Final scoped evidence: all five campaign unit tests, 24 existing Paradox frame-clock tests and 16 browser tests passed. Both new defect regressions failed before the fixes and passed afterward. Screenshots were inspected at 320×568 and 844×390. Logs are `test-results/paradox-depth-baseline.log`, `paradox-depth-unit.log` and `paradox-depth-final.log`. No commit or push was performed in this pass.
