# Temple Run, Soul World, Feudalism and Emerald Hands

Three agents investigated Temple Run, Soul World and Feudalism; parent integration investigated Emerald Hands, expanded root regression coverage and reviewed the combined changes. Existing artwork was sufficient, so no assets were generated or replaced.

| Game | Reproduced issue and resulting behavior | Details |
| --- | --- | --- |
| Temple Run | Audio failures no longer interrupt the run. Pause responds to the primary pointer press after swipes, without double activation from a later click; keyboard activation remains intact and the target reaches 44×44px. | [Audio, Pause and native swipes](temple-depth-pass.md) |
| Soul World | Domain rejects a jump issued in the same simulation tick without spending SP/cooldown; a landed cast still works. Mobile guardian/cast HUD elements no longer overlap the measured vitals, quest, toast and duplicate action/status panels. | [Grounded Domain and mobile combat](soul-depth-pass.md) |
| Feudalism | Native focused-button Space activation is preserved instead of issuing combat input; cancelled/lost map drags cannot continue panning on later pointer movement. | [Input and campaign playtest](feudalism-depth-pass.md) |
| Emerald Hands | Passive event modifiers pay their active fraction of the final frame, keeping earnings consistent across tested frame rates, including overlapping bonuses and penalties. | [Event-expiry earnings](hands-depth-pass.md) |

## Core verification

Final root `npm test` passed **732 tests** (32 Poker, 604 main, 20 One More Launch, 76 Feudalism), plus the 21-game smoke check. Temple audio/button/route/swipe/turn scripts, targeted Soul Domain/readiness/combat/checkpoint tests, and the full Feudalism domain suite are now part of the root command. Evidence: `output/arcade-four-games-final-core.log`. Agents additionally passed all 14 Temple CJS verification scripts and all 267 Soul tests; these broader runs overlap root coverage and are not added to its count.

## Browser verification

All **11 browser cases passed with clean suite exits**: two Temple, four Soul, three Feudalism and two Hands. Native-input Chrome suites use separately managed loopback servers. Temple covers over 600m of actual fallback-rendered swipe play, a corner/chapter, natural defeat/retry/reload, plus shorter default-WebGL swipe/Pause play. Soul declares a late-game checkpoint to test same-tick rejection, a protected grounded pulse, guardian combat, loot and reward/cooldown reload; it does not claim the checkpoint was earned in that run. Mobile geometry cases verify the corrected HUD separations.

Feudalism completes a fresh earned quest/recruit/forge/travel/combat/reward/reload sequence and tests actual button and map-cancellation input. Its phone inventory check does not change its catalog status as a keyboard/mouse game. Hands earns tap/infrastructure upgrades through native actions, verifies modal production pause, isolates a short existing event timer, and checks passive earnings and saved balances through reload. Individual notes identify fixtures, screenshots and exact result counts.

## Scope, assumptions and next step

The fixes preserve authored prices, reward formulas, route seeds, collision rules, skill damage and save formats. Domain requires zero vertical velocity as well as ground position; a deliberate Pause press should stop a run even without a compatibility click; event modifiers apply for their full active duration. Module/style cache versions are updated where needed.

Only reviewed source, tests and documentation are included. Existing unrelated untracked experiments, launchers, historical captures and native build/release artifacts remain local. These automated desktop Chrome/touch-emulation checks do not establish physical-phone performance or long-session human balance. Next useful step: longer default-WebGL Temple play and Soul guardian combat on a physical phone, plus a full Feudalism keyboard session and a Hands prestige cycle.
