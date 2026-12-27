# Emerald Arcade art and gameplay review

## What to try in Pepe Feudalism

- Open **Crown → Preview classes**. Compare the three kits across Ready, Step, Strike and Stride. Each has a proposed starting skill with two choices. The preview uses the existing armor poses and has no access to gold, progression or the save.
- Enter a forest encounter and leave Crown alone. Troops start on Attack, advance and choose targets independently. Crown waits for input. Move with WASD or click the ground. Hold Space to strike within reach or click an enemy to pursue and strike. Steering with WASD cancels pursuit. Keys 1 through 4 or the matching buttons override the troop order with Follow, Hold, Attack or Retreat.
- Sweep (Q) and Rally (E) cost 20 and 30 MP. The provisional combat pool starts at 100 and recovers 8 per second of simulation time. Pausing freezes recovery. R uses an owned healing draught. This tuning needs player feedback, especially at high Wisdom.
- Open **World map → Overview**, or select a name and press **Inspect**. Inspecting a route leaves the party in place. Travel still follows the existing roads. Three port positions changed to match the coast, which slightly changes travel times. Town labels, entrances and movement obstacles follow each of the eight paintings.

## Proposed next playtest

Keep Crown as the player character and let players try a new specialization in town. Start with a shared set of basic abilities, then unlock one active skill and choose between two upgrades in each branch. Use weapon and armor synergies and allow switching before spending permanent points.

| Path | Current preview kit | Proposed play style |
| --- | --- | --- |
| Vanguard | Basalt, Ember Maul, Furnace Shield | Stagger a line, then choose defense or a warband buff |
| Tideblade | Leather, Sapphire Saber, Compass Buckler | Dash and counter, or group targets for the front line |
| Warden | Jade, Lotus Scepter, Petal Shield | Mark a target, then heal allies or restrain enemies |

**Tentative controls.** Consider moving spells, healing draughts and a future mana potion to a configurable number row. Keep troop order buttons usable by mouse and touch. No number remapping or MP potion ships in this pass.

**Exploration proposal.** Trial direct access to town services and free map steering in one region. Use a Crownhaven contract to reveal a river crossing and unlock a new quest battle. Offer a safe main road and a shorter marsh route with visible roaming patrols. Randomize the patrol and encounter location. Signal danger before contact and give the party a way to evade it. Keep cleared crossings open and prevent consecutive ambushes after returning from combat. Compare time to first battle, interrupted journeys and players reaching the newly unlocked area before expanding the map.

## Art review workflow

Run `node scripts/audit-arcade-art.mjs` with a Playwright browser installed. Set `ARCADE_BROWSER_TEST_CHANNEL=chrome` to use installed Chrome. Open `output/arcade-art/review/index.html` for per-game checks, screenshots and the expandable register. Its companion `inventory.json` maps repository paths to observed opening screens and review status. Local screenshots and generated reports stay out of Git.

- **Keep identity** preserves the original Crown and Pepe troop sheets. Check animation crops before considering any new source art. The alternative frog soldiers were rejected.
- **Class preview** means exploratory equipment and icons. **New candidate** tracks artwork in the prompt log awaiting visual sign-off.
- **Superseded** retains previous source art for comparison. Check references and prior builds before removing anything.
- **Review** is the default. The inventory includes tracked image and model files under shared assets and the game directories, plus observed loads. An unseen file may belong to a later encounter, an alternate skin or documentation. Procedural drawings and embedded data need separate review.
- Record decisions in `docs/arcade-art-review.json`. Add a path to one group only. The audit checks for duplicate decisions and missing tracked files. Keep generated source prompts and shipped filenames together in `docs/arcade-art-prompts.json`.

For the next review, capture an early and late encounter on actual phones, compare the roster and equipment against the original characters, and review provenance before considering art final.
