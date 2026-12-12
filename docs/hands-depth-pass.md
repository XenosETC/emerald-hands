# Emerald Hands event-expiry earnings

Passive production previously reduced all event timers before paying for the elapsed frame. If a boost expired partway through that frame, its remaining active fraction earned nothing. The opposite occurred for an expiring production penalty. Two regressions reproduced frame-rate-dependent earnings, including a half-second Flush processed in a one-second frame.

`advancePassiveProduction` now splits the existing bounded frame at each active timer expiry. It pays the production rate that applied before each boundary, expires that timer, then pays the remaining time at the next rate. There are only four timed production modifiers, so at most four expirations split a frame. The existing one-second catch-up cap, multiplier values, cooldowns, tap rewards, prices, save schema and event selection rules are unchanged. Existing event artwork remains appropriate.

Files: `app.js`, its cache version in `emerald-hands.html`, `scripts/emerald-hands.test.cjs`, and `scripts/browser/hands-depth.spec.cjs`.

## Controller checks

All **31** Emerald Hands tests passed cleanly. Two new cases compare a half-second boost at 1/10/30/60/120 FPS and overlapping Rage/Corruption/Flush/Scroll expirations at 1/30/120 FPS against the exact piecewise earnings. Existing coverage retains blocked saves, modal/paused production, purchase costs, cycle/prestige persistence, event art lifecycle and the automated progression policy.

Evidence: `output/hands-depth-before.log` reproduces both failures; `output/hands-depth-core.log` records the corrected suite.

## Native browser/mobile checks

Two Chrome cases passed with clean exit at 320×568 and 844×390. They earn the first tap upgrade and infrastructure through actual button presses and purchases, verify an open upgrade panel freezes production, and isolate a short existing Flush timer without seeding currency or changing its production/multiplier. Observed earnings match the active fraction and timer expires. The cases pause and save, reload, verify both upgrades and the banked balance persist, and check page errors/document overflow. A portrait production screenshot was visually inspected.

An initial reload assertion compared against an earlier live balance even though passive income continued during the screenshot/save actions; the final check compares the actual paused save and permits normal production after reload. Evidence: `output/hands-depth-browser-final.log`, screenshots under `output/hands-depth-browser/`.

## Limits and next step

The correction assumes an event pays its existing multiplier for its full active duration, including a fractional final frame. It does not award offline time or change event duration. These are controller and desktop Chrome viewport checks, not physical-phone or human economy balance approval. Next useful check: a longer phone session through overlapping events and a prestige cycle under real frame-rate drops.
