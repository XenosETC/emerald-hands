# Remaining-game gameplay and mobile pass

This pass covers KONTRA, One More Launch, Pepe Wars and Satoshi System. Three agents handled the first three games; parent integration handled the simulation save guard, shared test integration and release verification. Existing art remained appropriate, so no new assets were generated.

| Game | Change | Details |
| --- | --- | --- |
| KONTRA | Combat commands are ignored while paused, and lethal frames stop collecting pickups. Paused grenades are no longer spent on resume; death cannot consume a health/weapon pickup or restore armor. | [Combat and recovery](kontra-depth-pass.md) |
| One More Launch | Independent keyboard/pointer sources preserve still-held steering and boost inputs. Mobile recovered-flight reports no longer overlap fresh pad telemetry or the launch deck. | [Held controls and debrief](one-more-launch-depth-pass.md) |
| Pepe Wars | Already-earned kill rewards settle before terminal victory/defeat recording; short-landscape recruitment targets reach 44px. | [Siege settlement and touch](wars-depth-pass.md) |
| Satoshi System | Stale tabs cannot overwrite newer deterministic ledger histories; a visible reload action restores the latest checkpoint. | [Conflict and reload](satoshi-depth-pass.md) |

## Core verification

Final `npm test` passed **621 tests** (32 Poker, 569 main, 20 One More Launch), plus the 21-game smoke check. The new One More Launch input tests are part of the root command. Satoshi's deterministic continuation fixture now uses independent checkpoint copies; its new competing-tab tests verify stale-write rejection explicitly. Evidence: `output/arcade-remaining-final-core.log`. Changed-file whitespace and staged-file checks accompany the release.

## Browser verification

Twenty distinct Chrome cases passed across clean suite exits: six KONTRA, four One More Launch, four Wars, and six Satoshi cases. Coverage includes native multi-touch combat, natural defeat/redeployment, all three KONTRA mission openings, complete heat/fuel flight failures and earned upgrades, two earned-income siege victories, terminal reward fixtures, sequential cross-tab ledger preservation/reload, and phone/landscape debrief/control bounds. Individual notes identify deterministic fixtures and test-only read access rather than claiming unassisted human play. Local screenshots were inspected.

The browser helpers used separately managed loopback servers to avoid the previous Windows Playwright-owned-server teardown stall. Helpers, logs and screenshots remain in ignored `output/`; source tests and documentation are committed.

## Assumptions and next step

Opposing held steering inputs cancel to neutral and release restores remaining input. Earned unit kills count even if a base falls later in that combat update. Satoshi rejects competing histories instead of merging them and does not provide atomic simultaneous writes or cloud saves. Core game prices, reward formulas and progression rules are preserved. Physical-phone performance and longer human balance sessions remain unverified.

Next useful check: a physical-phone session using separate steering/boost fingers in One More Launch, native pause/resume combat in KONTRA, and a full Wars siege.
