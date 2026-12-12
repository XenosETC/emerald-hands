# Pepe Feudalism input recovery and fresh campaign playtest

## Reproduced input failures

The global combat Space shortcut prevented the native Space activation of focused buttons. Focusing **Pause battle** and pressing Space left the battle running; the event instead reached combat attack handling. The same interception affected ability/order buttons. A real keyboard browser regression failed before the correction.

The keyboard handler now leaves focused buttons, links, editable controls and modified browser shortcuts to their normal behavior. Escape dismissal and scroll Tab navigation remain handled by the game. Real Space activation now pauses/resumes battle, casts Sweep and changes an army order. The handler was formatted into readable branches while preserving the existing game actions and balance rules.

World-map dragging also survived a browser touch cancellation. After a real Chrome touch start/move/cancel sequence, later mouse hovering moved the camera by roughly 227 horizontal and 121 vertical world units without a held pointer. That regression failed before the fix. Pointer cancellation, lost capture and window blur now clear the drag so hovering cannot continue a cancelled pan.

Files changed: `pepe-feudalism/main.js` and its cache version in `pepe-feudalism/index.html`. There are no new runtime modules, dependencies or assets. The catalog remains keyboard/mouse; this does not claim a complete mobile combat control scheme.

## Domain tests

`npm test --prefix pepe-feudalism` passed **all 76 domain tests** with a clean exit. These existing tracked tests cover campaign/equipment economy, quest acceptance and rewards, recruitment, casualties, reserves, weapon techniques, town routing, combat objectives, save migration and travel. Syntax and scoped whitespace checks passed.

## Browser playtests

The final installed-Chrome run passed **all three cases with a clean exit** in 16.1 seconds:

- A disclosed first-battle input fixture verifies native Space activation of focused Pause/Resume, Sweep and Hold controls, including a full second of unchanged battle time while paused.
- Actual browser touch input verifies map panning stops after cancellation and later mouse hovering leaves the camera unchanged.
- A fresh campaign uses earned starting funds: move Crown in town, accept Raiders in the Briar, recruit one Reed Spearman for 35 gold, strengthen weapons for 70, travel to Briar Forest, and win the actual encounter using army Attack, target clicks, Space attacks, Sweep and Rally. An open inventory freezes combat. Victory returns four promoted survivors in the observed run, adds the existing 85 gold and Jade Fragment/Healing Draught loot, and marks the contract ready. Returning to Crownhaven and claiming its existing 45-gold reward leaves 165 gold. Reload preserves the completed contract and gold, while unrelated Arcade storage remains unchanged. The final inventory also fits a 390×844 viewport without document overflow.

The tests use the existing read-only `feudalismDiagnostics` interface; the fresh quest playthrough uses no prepared currency, army, damage or enemy fixture. Desktop victory and phone inventory screenshots were visually inspected. Evidence is in `output/feudalism-depth-pass-final/`; the two reproduced baseline failures remain under `output/feudalism-depth-before/`.

Run `node output/run-feudalism-depth.cjs --output=output/feudalism-depth-pass-final` to repeat. Its external-server config/runner are `output/feudalism-depth.config.cjs` and `output/run-feudalism-depth.cjs`, using port 43813. The runner shuts down its server and all processes exited normally.

## Scope and limits

The new browser spec is `scripts/browser/feudalism-depth.spec.cjs`. All Feudalism runtime modules and assets were already tracked; existing untracked launchers and historical `pepe-feudalism/docs/` artifacts were left untouched. No broad directory add, commit or push was performed by this agent. Existing artwork already supports the tested flow.

These are automated desktop Chrome play sequences, a phone-sized inventory layout check and deterministic domain tests. They do not establish physical-device combat usability, full campaign balance or human fun. Next useful check: a human keyboard session through Reedwatch and Ashfang Keep, including changing browser focus during a battle and panning with a pen or trackpad.
