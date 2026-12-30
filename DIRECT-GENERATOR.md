# Direct-generator experiment

Current new-trip generation is v14 woodland-playtest-v1: see PLAYTEST-V14.md and WOODLAND-ROSTER.md. All v1–v13 generators/inventories/values remain frozen; v14 changes only the approved Hedgehog pool, Deer/Moose forage and apex nutrition profile. The direct-v6 implementation/evidence below remains frozen for v2 saved trips and historical research; its reliability figures do not measure the new forests/species. They also predate the global pre-action-visibility capture safety rule, NPC Snake Ambush/slower movement and Mouse Squeeze: historical difficulty measurements remain historical, while historical map geometry/checksums are unchanged. V5 Mouse terrain, v6/v7 Rabbit and v8 wildlife are also outside those measurements. Reproduce old behavioral experiments from their historical commits, not the current engine.

Updated: 2026-12-27

**Approved for gameplay by Pete on 2026-12-27 without further tuning.** New version-2 trips now use this frozen generator and three ascending map difficulties (2→3→4, not 2→2→2). Mouse and Snake remain available; selection shows each animal's earned stars and levels through highest completed + 1. Animal unlocks and additional species remain deferred. Authored and version-1 generated saves retain their original maps/scoring.

## Result

[Independent validation](calibration/direct/report.md): 360 unseen maps, 17,280 foraging attempts, 1,080 exit-focused attempts and 6,912 no-retry trip attempts. All 360 individual and 144 full-trip escape certificates replay. Separate structural stress: 244/244 maps through difficulty 100. Sampled levels 1–15 take ~9 ms at p95 for construction plus escape verification on this desktop; physical-phone performance is untested.

**Difficulty reliability remains below the provisional research goal:** 265/360 (73.6%) within the provisional broad normalized-yield bands; Mouse 63.9%, Snake 83.3%. The proposed ~90% goal was not met. No held-out maps were discarded, no thresholds widened, and no difficulty parameters retuned from those results. These bands differ from the old screened-map metric; do not compare their hit rates directly.

## Construction

- `src/calibration/direct-generator.ts`, version `direct-woodland-experiment-v6`.
- Mouse base 12×16; Snake 14×20. Add two cells to each dimension every five difficulties. One predator initially; add one every three difficulties.
- Density recipes depend on difficulty, never seed. The explicit 15-entry terrain sequence repeats above 15; dimensions/populations continue growing. Seed changes shapes, placements and roaming territories, not counts or target densities. The repeating recipe is not a claim of calibration beyond tested levels.
- Rock fractions of interior: `.12,.16,.22,.10,.16,.24,.12,.17,.22,.10,.20,.23,.11,.16,.21`.
- Grass fractions of remaining interior ground: `.50,.42,.30,.60,.48,.30,.58,.42,.32,.65,.40,.35,.62,.47,.35`.
- Correlated spatial fields create coherent formations/patches; exact rounded terrain counts. Reject individual rock placements that disconnect ground or create an articulation tile in the interior ground graph (the boundary exit attachment is excluded). This is bounded terrain construction, not rejection of whole maps based on simulated difficulty.
- Whole-map food item density scales with area. Integer apportionment preserves nearest total item count and then nearest food-value density while keeping each species’ mix. Rounding prevents literally exact density at every map size.
- A meandering sheltered edge path joins start and exit; predators start/idle on the far side. Fixed proportions of food are placed in nominally exposed versus sheltered locations. Animal sensing, movement, hunting, fleeing, sniffing and player abilities are unchanged; pursuit is not confined to the idle territory.
- Guarded fraction starts at .40 for Mouse/.25 for Snake, rises .02 per difficulty and caps at .80. Patrol radius starts at two and rises by one every ten difficulties; only roaming geometry changes.
- Inputs are bounded to difficulties 1–100. Cheap structural validity is checked; `certifyTrip()` performs exactly one actual-engine replay of the constructed path. A failed witness is “uncertified,” not proof of impossibility. There is no foraging simulation, difficulty estimate or candidate reselection in these functions.
- `generateDirectTrip(species, N, seeds)` creates N/N+1/N+2; starting level must be ≤98. Offline trip trials exercise real intermediate transitions and final-only homecoming. The live worker passes version-2 trip metadata into the replay so prey phases match actual generated gameplay. It tries at most eight structural/viability candidates, never rejects measured difficulty, and does not certify a full clear.

[Two seeds each for levels 2, 3 and 4](calibration/direct/gallery.svg) show the fixed composition with varied geometry. The gallery is a topology diagram, not replacement artwork.

## Evaluation and reproduction

Exploratory tuning used master seed 20261227. Wider roaming, different cover recipes and two initial predators did not eliminate map-to-map variance. The final distribution was frozen at `9c28c4d` before independent seed 90261227. Later stable top-k/distance-cache optimizations preserve all 360 geometry checksums and all escape replays.

Use Node 24. Output directories must be new; completed experiments are not overwritten.

```sh
npm run tune:direct -- --seed 90261227 --maps 12 --trials 48 --tiers 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15 --species mouse --trips --out .local/reproduce-direct-mouse
npm run tune:direct -- --seed 90261227 --maps 12 --trials 48 --tiers 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15 --species snake --trips --out .local/reproduce-direct-snake
node tools/direct-stress.mjs .local/reproduce-direct-stress
node tools/direct-report.mjs
node tools/direct-gallery.mjs
```

The last two commands rebuild the report/gallery from checked-in evidence. `--knobs` accepts JSON overrides for new training experiments; do not use validation outcomes to tune and then call the same seeds untouched. Construction errors abort a run rather than silently skipping a seed. Timeouts remain explicitly recorded and fail in-band acceptance. Ordinary policies retain the original equal careful/balanced/ambitious mixture; separate exit-only trials are not difficulty measurements.

## Integration and remaining limits

Runtime trip version 2 means this exact frozen direct-v6 geometry, not whatever a future tuning experiment produces. Version 1 remains unchanged. At final homecoming, v2 weighs each map's food by 1.025^(its map difficulty−1), sums, subtracts fixed death deductions and rounds once. Intermediate points remain raw. New scores have a separate v3 best-score namespace; earned stars carry forward and any completion opens the next selectable level. The cap is level 98/map 100. Worker errors/cancellation never replace saved progress.

Pete will judge further tuning by play. Map-to-map encounter variance, especially Mouse, and the sheltered-edge design remain human-review questions. Connectivity/escape witnesses do **not** certify full-food collection or attainable maxima. Actual-phone performance is still unmeasured; desktop Chromium/WebKit/Firefox verify worker responsiveness through the highest supported trip. Use new holdout seeds and a new runtime generator version if changing the distribution.
