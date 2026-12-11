# Visible pet motion while dragging

The pet stopped its walking animation on pickup and reverted to a subtle idle stretch. While dragging, it could appear static. It now has a visible lifted bob/tilt pose throughout mouse or finger carrying, then a short happy hop on release before returning to idle. Its existing fifteen-second placement grace period and later wandering are preserved. Existing sprite artwork is reused.

Pointer cancellation, lost capture, window blur and hidden-page transitions clear the carried pose. A new blur regression reproduced a stuck carried class before cleanup was added. Pointer capture is released explicitly so a cancelled carry cannot remain attached to later movement. Reduced-motion settings still suppress decorative animation while allowing direct positioning.

Files: `arcade-pet.js`, the homepage script cache version in `index.html`, and `scripts/browser/pet-carry.spec.cjs`.

## Pet animation checks

Eleven Chrome test cases reported passing assertions: five carry/release/cancel/blur/resumed-wandering cases plus six existing motion/position checks. Mouse and touch cases verify that the computed transform actually changes while held, rather than checking only a CSS class. They verify the release hop, return to idle, later walking, reduced motion and unchanged pet saves. A phone carried-pet screenshot was visually inspected.

Evidence: `output/pet-carry-final.log` (ten cases) and `output/pet-resume-browser.log` (resumed wandering). The browser processes stalled during server teardown after all passing results and were interrupted; no clean suite exits are claimed. These are Chrome touch emulation and viewport checks, not physical-device verification.

## Next check

Refresh the homepage and pick up the pet. It should keep bobbing while you hold it, react when released, then resume roaming after a short placement break. Reduced-motion users retain direct movement without decorative motion.
