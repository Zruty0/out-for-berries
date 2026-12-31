# v16 — Bear buffet and one-tree corner sight

Updated: 2026-12-30

## Rules
- **Adjacent diagonal sight:** two flanking trees, or one tree beside ground/grass, reveal the immediately adjacent diagonal in every orientation. Never extend this exception farther down a diagonal or through a tree/rock corner. Shared player/NPC sight uses the same rule; existing aerial/Tall sight, Mouse Squeeze, concealment and pre-action capture safety remain separate.
- Existing saves gain only the newly visible one-tree corner cells on load; arbitrary missing currently visible cells still invalidate a save. Offline historicalPlaytest replay keeps the original two-tree-only rule and immutable route results. Historical generators/receipts are untouched.
- **Bear buffet:** v16 replaces half the Rabbit/Squirrel/Raccoon slots (rounded down per kind) with berries/acorns/mushrooms. Keep every Deer slot, all food positions and total item count, geometry, exits, starts and rival draws. Roughly64% stationary forage instead of43%; partial cycles round naturally. No added food slots or respawning player-collected food.
- Exact14-slot cycle: berry/acorn/mushroom/Rabbit/Deer/Squirrel/Raccoon, then berry/acorn/mushroom/berry/Deer/acorn/mushroom. Plants remain10/10/20 points and4/4/8 nutrition; Deer remains60 points/45 nutrition. Other foods, eight-neighbor Grab, hunger75/200, Sated100/drain3 and expense1 are unchanged.
- “Same total food” here means **same item count**, not unchanged aggregate points/calories. New inventories have correctly reduced score ceilings and tally-derived nutrition. Forage alone is below half the score budget; Gold still requires Deer. Existing records retain historical ceilings, and old v1–v15 maps/inventories are never rebuilt with the new mix.
- Only Bear generation changes. All other thirteen species delegate exactly to v15; fresh trip metadata is16. Start a fresh Bear trip for the new mix. All other v15 behavior remains documented in PLAYTEST-V15.md.

## Preparation and evidence
- The bounded actual-engine witness now takes an immediately reachable meal before pursuing estimated future meals, and excludes climbed Squirrels as ground-hunter food goals. No additional attempts, map patches, seed screening by score, hunger changes or Gold requirement. This fixes a planner chasing hypothetical food while ignoring food it can collect now.
- Tests: tree-corner.test.ts (all species/directions/open flanks, NPC sight, narrow save repair, historical behavior); buffet.test.ts (fixed counts/Deer/geometry/actors, exact historical delegation, score/food-return/nutrition ledgers); tree-corner.spec.ts and buffet.spec.ts (real generated saves, visible controls, multi-food Grab/reload).
- No new assets/audio/playable Falcon/unlocks. Automated witnesses are finite correctness evidence, not physical-phone or human balance proof.
