# Woodland roster — mobile-testing release

Updated: 2026-12-27

All five animals are selectable immediately; animal-unlock mechanics remain deferred. Wolf and Falcon are NPC predators, not playable animals in this release. Per-animal levels/stars, three ascending maps, final-only scoring and retry receipts remain unchanged.

## Species
- Mouse and Snake retain their existing behavior and food. New maps include trees; authored/v1/v2 saves keep their original terrain.
- Squirrel: acorns (10), berries (10), mushrooms (20), all ground forage. Base inventory 10/2/2, area-scaled. Climb/Descend each cost a turn on one tree tile; no movement while climbed, canopy routes or grass hiding. Climb resolves before fox capture. Elevated sight radius5 ignores obstacles. Fox loses sight, cannot enter the occupied refuge, pauses one turn if pursuing and returns to its long patrol. Owls can still enter/capture.
- NPC Fox: one cardinal step every turn, no spotting/rest pause; close pursuit at Manhattan distance1–2 does not expire behind cover. Ordinary sight is Manhattan4 with terrain occlusion. Patrol goals are distant reachable points, not local loops.
- NPC Owl: one cardinal step on three of four turns, radius4 unobstructed sight, flight across interior rocks/trees. No NPC Swoop.
- Player Fox: mice (30), grounded squirrels (30), berries (10); base counts6/2/2, area-scaled. Listen costs one turn and marks grounded prey within square radius6 at the end of that turn, without revealing terrain or persistent tracking. Markers clear on the next accepted action. Climbed squirrels cannot be seen, heard, entered or eaten. Grass hiding remains available. Wolves use the established ground-predator pursuit/rest/search cadence, without raccoon sniffing.
- Player Owl: mice (30), squirrels including climbed ones (30), snakes (25); base counts6/2/2, area-scaled. One cardinal flight step per action; radius5 unobstructed sight. Prey retains occluded radius2 sight but always detects adjacent owls, including diagonals/over obstacles. Prey gets a second committed step every fourth turn and brakes for newly occupied cells. Swoop crosses two cardinal squares to existing unaware prey in one turn; no charge, diagonal strike or empty escape target. Trees automatically protect against falcons; no Hide/Roost action.
- Falcon: three-square cardinal committed passes, with a stationary braking turn before changing direction. Tracks a fixed attack point through the pass, then continues in the same direction for two turns after a miss and resets with a braking turn. Full traversed-cell/forward-three-cell danger is previewed, including intermediate steps. Trees override the whole attack footprint. May cross trees, but trims a pass endpoint back to a non-tree landing; boundaries stop movement rather than wrap or teleport. Sight radius4. These exact cadences/ranges are initial tuning defaults.

## Terrain and saves
- Trip metadata **v3** resolves frozen `woodland-roster-v1` in `src/game/woodland-generator.ts`. Preserve v1/v2 seed interpretation; future geometry changes need a new version.
- Each selectable level uses one pair from oak/pine/birch, shared by all three maps. Both species occur in every map, in spatial patches. Pair cycles by selected level, not seed.
- Map difficulty controls rock-to-tree conversion fractions: 75/25/55/85/20%, repeating every five maps. Spatially correlated selection retains formations. Boundary rocks stay rocks. This gives tree-heavy and rock-heavy Mouse/Snake maps, not independently scattered replacements.
- Squirrel also gets dispersed ground refuges (12% of base interior open cells), including its starting square. Fox/Owl get additional dispersed ground trees (8% of interior area). Trees remain one traversable ground cell; ground sight is occluded, elevated sight is not. Squirrel and Owl refuge rules are species-specific.
- Mouse/Squirrel base dimensions12×16; Snake/Fox/Owl14×20. Dimensions +2/+2 every five map difficulties. Squirrel starts with two predators (fox/owl), adds one every three map difficulties; other modes keep the direct profile's population growth. Animal abilities never scale with difficulty.
- Direct construction uses at most eight structural/actual-engine escape attempts, without difficulty simulation/rejection. Existing v2 stock/history/scores/stars remain readable. New v3 scores use the same final per-map weighting and score namespace; raw food ceilings are species-specific.
- Supplied originals preserved in `public/sprites/`: squirrel, fox, owl, wolf, falcon, trees. Tree sheet uses three isolated crops; cached cleanup/scaling, owl white-matte removal and facing correction retain enclosed highlights. No new audio.

## Verification and limits
- Unit coverage: close fox pursuit/safe climb/vision, owl capture while climbed, Listen, prey climbing/extra movement, unseen Swoop, falcon full fan/tree immunity/braking/committed direction/two-turn fly-on, all five final98/99/100 trips, save validation and random action/retry sequences.
- Silent browser coverage: all five choices, native workers, actual touch/keyboard Climb/Listen/Swoop, three new-species full journeys, stars, old saves, reloads, 320px layout/accessibility and supplied art.
- Historical direct-v6 holdout figures apply only to that historical distribution, not these new forests/species. No new claim of calibrated human difficulty or universal full-food attainability. Escape witnesses are not full clears. Physical-phone performance and balance await Pete's testing.
