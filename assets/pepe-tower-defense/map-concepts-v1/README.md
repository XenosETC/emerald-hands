# Defense map concepts - 2026-10-25

Created with the built-in imagegen tool for visual review before gameplay integration. These are generated concept boards, not tested playable maps. The current game is unchanged. Original outputs remain in the Codex generated image directory.

## Final assets

- jade-marsh-v1.png: mossy island terrain, winding ochre road, teal water, frog shrines and lily pads. Closest visual continuation of the current courtyard.
- ember-forge-v1.png: charcoal basalt, pale angular road, restrained perimeter lava, frog smithy architecture. A shorter route direction; lower pads need repositioning toward the road during implementation.
- moonlit-terrace-v1.png: blue/violet floating temple, pale curved road, gold lanterns and emerald destination. A night palette alternative with a broad hairpin.

All three visually contain nine empty foundations and an emerald destination. Paths, foundations and destination art are baked into these preview images. Before integration, author exact centerlines/build coordinates, check tower and projectile contrast/scale against these surfaces, replace the destination illustration with the existing live relic sprite, and validate phone cropping and campaign balance. Some empty foundations sit too far from the road for short-range base defenders; do not assume the generated layouts are balanced. No new mechanics or intended difficulty ratings are asserted.

## Prompt set

Shared generation brief: stylized-concept, landscape 16:9 near-overhead orthographic tower-defense game board; crisp hand-painted 3D fantasy style; jade stone, gold ancient frog-temple trim and emerald crystal accents. One continuous unobstructed enemy road from left to a small relic destination on the right, nine empty low round foundations on flat land, clear spacing for large tower sprites, readable center and detailed outer border. No towers, enemies, characters, UI, text or watermark. Current courtyard and relic art were inspected for coherence; they were not supplied as edit targets for the new boards.

Jade Marsh brief: mossy islands, dark teal marsh water, lilies, reeds, outer frog shrine ruins and fireflies. Wide muddy ochre stone road sweeps upward, downward, then toward the right destination. Warm daylight, controlled vivid greens, sparse center detail.

Ember Forge brief: a basalt courtyard with a wide pale road in staggered bends. Perimeter lava, small forge vents, bronze mechanisms and frog-faced smithy walls; dark quiet playable terrain and restrained orange versus emerald lighting. Correction used the initial generated Forge image as its sole edit target: remove the entire extra lower road and replace it and its curbs with continuous dark basalt paving. Preserve the upper-left-to-relic road, nine existing foundations, camera, architecture, shrine and lighting.

Moonlit Terrace brief: slate-blue tiled suspended temple courtyard, a flowing pale horseshoe road, restrained violet flowers, gold lanterns, frog guardians and clouds at outer borders only. No fog over the battlefield. Correction used the initial generated Terrace image as its sole edit target: add one matching empty round foundation approximately 17% from the left and 52% from the top, below the left entry road. Preserve the other eight pads, path, lighting, shrine, camera and scenery.

## Source output identifiers

- Marsh: exec-01ce7d4d-ce28-4473-93b0-864a93dc2089.png
- Forge selected correction: exec-8fe1ddfe-6872-4f48-aa52-a890406d8a1d.png
- Terrace selected correction: exec-600e3aea-129a-41d1-bc4c-6f251e804809.png

Source directory: C:/Users/Phantom Assassin/.codex/generated_images/01a112bd-f311-78e3-95fb-5a36bcd7647d/
