# Playtest corrections — v14 / woodland-playtest-v1

Requested corrections and initial tuning, 2026-12-30. Fourteen animals; no audio, art or unlock expansion.
Frozen v1–v13 generators, inventory, values and receipts remain available unchanged.
Current behavior fixes also apply to resumed trips; only new generation/balance is versioned.

## Hedgehog encounters
Fresh v14 Hedgehog predator slots draw independently Wolf60/Fox20/Badger20 from difficulty2, with the original counts, locations, terrain, food and patrols. Difficulty1 remains peaceful. Other pools are unchanged. NPC Wolf explicitly hunts exposed Hedgehog quarry but drops curled quarry to patrol. Playable Wolf diet remains Rabbit/Deer/Moose only.

Curl protects six accepted resolutions including activation, then one ordinary recovery opportunity. Old shorter windows finish safely. Fox waits; Badger retains its committed unroll-instead-of-attack counter. Other predators clear pursuit and patrol without protected capture or overlap. Manual Unroll remains a vulnerable action.

## Deer / Moose browse
Fresh v14 keeps all original terrain/start/exits/actors/patrols and deterministically thins existing sector-spread food order. Base counts10/8/3, values6/8/12 =160 points: Deer shoots/clover/leaves, Moose shoots/twigs/leaves. Counts round each base count × area/192 independently; this is about half density, with at most13 raw points difference versus the old area-rounded inventory. Metadata and score ceilings use the true counts/prices. No unreachable-item filtering or protected patches. Rabbit and all other inventories remain unchanged; v1–v13 receipts retain original map-owned values.

## Hunger and bounded evidence
Fresh v14 Wolf/Bear both start **Hungry at75/200**, as requested in the follow-up. Cap200, Sated≥100, Hungry1–99, Empty0 immediate starvation. **Drain3 per accepted action for both.** Fixed nutrition is independent of score: Wolf Rabbit35/Deer55/Moose75; Bear berry4/acorn4/mushroom8/Rabbit25/Deer45. Pickup/refill precedes drain, including exits; caps discard exact overflow. Free/invalid actions, redraw and reload do not drain. Carry/retry, Hungry Bear non-victory and Hungry Wolf grade-loss/zero-star advancement are unchanged.

Metabolic **score expense remains1 per accepted action**, separately from nutrition drain3. Gross map-owned food tallies/receipts/grade stay intact; expense is deducted once and unweighted. V14 reserve derives strictly from entry + nutrition(tallies) −3×turns −overflow, clamped only on the final starvation drain. No saved arbitrary nutrition credit. V13 keeps its exact360/480/120/raw-refill/drain1/expense1 ledger semantics, not a conversion.

The real-engine certifier uses bounded routes (at most8×(width+height) actions per map, at most8 structural attempts). Future BFS nodes are only geometric estimates; each selected real Wolf action recomputes its fixed current-visible path. Food goals use nutrition per travel cost, not score; exit budgets use actual remaining-route estimates and current capacity, not an unattainable reserve greater than200. Bear reach indexing sums co-located plants/prey and uses the engine's exact small-food/corner rules. Proof requires a Sated victory, never exit-only acceptance. No terrain patches, grade screening or runtime statistical calibration.

All six fixed seeds835111/835222/835333 at levels1/25/98 per species are retained under `calibration/playtest-v14/`. The initial Wolf3/Bear4 candidate starved Bear98 at429 actions; all other candidate routes survived. Reducing Bear to3 kept finite pressure and all six final routes survived. A transient route-index regression incorrectly overwrote co-located plant nutrition; its full failed sample set is retained separately. Final validation also caught Deer sharing an adjacent plant tile: Grab now takes only the plant, never the large occupant. The previous sample set is retained as pre-collocated-grab-fix; final indexing distinguishes landing nutrition from small-only adjacent nutrition. Original `calibration/apex` and `calibration/direct` evidence is untouched. The earlier150-start `current.json` and all candidate files are retained unchanged. After Pete requested Hungry starts, all six fixed samples were rerun at75; the current witnesses are `hungry-start-75.json`. Evidence tooling requires a new label and refuses to overwrite an existing file.

| Final route | Turns | Hungry turns | Pickup actions | Lowest reserve | Final reserve |
|---|---:|---:|---:|---:|---:|
| Wolf1 |79|17|5|66|113|
| Wolf25 |142|19|8|63|122|
| Wolf98 |468|68|34|32|122|
| Bear1 |48|21|9|48|136|
| Bear25 |184|81|39|27|149|
| Bear98 |530|115|125|2|133|

These are omniscient, finite actual-engine food/escape witnesses, **not human calibration, difficulty ordering or full-clear guarantees**. Every measured outcome is retained. Food search can still fail/starve; generation rejects uncertified candidates without altering them.

## Bottom gauge
Wolf/Bear show a compact accessible meter immediately beside Wait, with a midpoint tick, status label and Hungry hatching. No duplicated header reserve or numeric threshold/cap explanation. V14 uses reserve directly on0..200. For legacy v13 display only, reserve0..120 maps linearly to0..100 and120..480 to100..200; `aria-valuenow` is normalized to two decimals while saved reserve, receipts and score remain untouched. Gauge redraw/reload is purely presentational.

## Current behavior (all supported trips)
- Player Daze unroll immediately exposes legal capture; exact old pending journals migrate without losing unrelated commitments.
- Charge stuns during impact AND the next accepted action, followed by a normal opportunity before re-stun.
- Visible stunned animals show two pause bars and accessible skip-turn text, never a role badge or fog leak.
- Daze/Charge targets have default yellow outlines and direct cell controls; optional filtering remains free.
- Wolf traverses only the fixed pre-action visible set. All species/NPCs see one immediate diagonal between two trees, not a longer corridor or mixed corner.
- Bear adjacent Grab uses the berry/acorn/mushroom/Rabbit allowlist. Deer is landing-only; Moose is not Bear food. Rival planning/reservations match execution.
- Immutable historical Apex route replay is isolated behind `createEngine(...,{historicalApex:true})`; never used by current play or generation acceptance.

See THICKET.md / APEX.md for historical launch behavior and the dated correction summaries.
