# Other arcade games: combat, saves and mobile play

Three agents investigated games outside the recent Runner/Poker/Tower work, and parent integration checked Unstable Launch input. Existing artwork was sufficient; no generated assets were needed.

| Game | Reproduced issue and fix | Files and detailed evidence |
| --- | --- | --- |
| Relic Rumble | Movement/gravity/knockback advanced per rendered frame while attacks used elapsed time. Combat now ticks at the existing 60Hz baseline independently of rendering, with bounded catch-up and retained input. | [Combat timing](relic-depth-pass.md) |
| Space Unchained | Lower FPS discarded gun cooldown fractions and reduced firepower. The gun preserves its remainder. At 320px, oversized stacked actions collapsed the playfield and overlapped HUD text; compact actions restore usable art and HUD space. | [Combat and phone layout](space-depth-pass.md) |
| Rocket Simulator | Stale hangars overwrote newer purchases and flight rewards. Operations refresh accepted progress, retain only pending local flight earnings, recheck costs and preserve the active launch build. | [Economy and recovery](rocket-depth-pass.md) |
| Unstable Launch | Native held Enter repeatedly activated the reactor button, accidentally banking/restarting flights. Repeated Enter/Space defaults are prevented while fresh native activation remains available. | [Held-key input](unstable-input-depth.md) |

## Core checks

Final `npm test` completed with all **613 tests passing**: 32 Poker, 564 main suites and 17 One More Launch, plus the 21-game smoke check. Evidence: `output/arcade-other-games-final-core.log`. The changed controllers and their new regressions are included in that root command. Scoped whitespace checks passed.

## Browser checks

The final combined Chrome run uses a separately managed loopback server so Playwright does not encounter the earlier Windows web-server teardown stall. It covers 14 cases: two native multi-touch Rumble sequences, four two-tab Rocket purchase/flight/restore sequences, three Space survival/abilities/layout sequences, one held-reactor-key sequence and four Unstable Launch screen/gameplay flows. Evidence: `output/other-games-final-browser.log`; screenshots: `output/other-games-final-browser/`.

All **14 browser tests passed in 2.3 minutes**, and the combined runner exited successfully with code 0. Earlier agent browser commands printed passing assertions but were interrupted during teardown, as recorded in their individual notes; the separately managed server avoided that stall in the final integration run. Space phone before/after screenshots were also visually inspected: the actual battlefield, all five HUD values, separate objective and compact action controls are visible.

## Assumptions, limits and next step

Rumble preserves existing 60Hz tuning; sustained rendering below 20Hz can still slow its bounded simulation. Rocket protects sequential stale-tab operations, without claiming atomic simultaneous localStorage transactions or cloud saves. Browser touch/viewport emulation does not establish physical-phone performance or human balance. No reward prices, save formats or artwork were changed.

Next useful check: a full Rumble tournament and longer Space flight on a low-power phone, plus repeated Rocket upgrade/failure/relaunch sessions with a second hangar open.
