# Playtest corrections — v14 / woodland-playtest-v1

Current rules approved 2026-12-30. Fourteen animals; no audio, art or unlock expansion.
Frozen v1–v13 generators, inventory, values and receipts remain available unchanged.
Current behavior fixes also apply to resumed trips; only new generation/balance is versioned.

## Hedgehog encounters
Fresh v14 Hedgehog predator slots draw independently Wolf60/Fox20/Badger20 from difficulty2, with the original counts, locations, terrain, food and patrols. Difficulty1 remains peaceful. Other pools are unchanged. NPC Wolf explicitly hunts exposed Hedgehog quarry but drops curled quarry to patrol. Playable Wolf diet remains Rabbit/Deer/Moose only.

Curl protects six accepted resolutions including activation, then one ordinary recovery opportunity. Old shorter windows finish safely. Fox waits; Badger retains its committed unroll-instead-of-attack counter. Other predators clear pursuit and patrol without protected capture or overlap. Manual Unroll remains a vulnerable action.

## Deer / Moose browse
Fresh v14 keeps all original terrain/start/exits/actors/patrols and deterministically thins existing sector-spread food order. Base counts10/8/3, values6/8/12 =160 points: Deer shoots/clover/leaves, Moose shoots/twigs/leaves. Counts round each base count × area/192 independently; this is about half density, with at most13 raw points difference versus the old area-rounded inventory. Metadata and score ceilings use the true counts/prices. No unreachable-item filtering or protected patches. Rabbit and all other inventories remain unchanged; v1–v13 receipts retain original map-owned values.

## Current behavior (all supported trips)
- Player Daze unroll immediately exposes legal capture; exact old pending journals migrate without losing unrelated commitments.
- Charge stuns during impact AND the next accepted action, followed by a normal opportunity before re-stun.
- Visible stunned animals show two pause bars and accessible skip-turn text, never a role badge or fog leak.
- Daze/Charge targets have default yellow outlines and direct cell controls; optional filtering remains free.
- Wolf traverses only the fixed pre-action visible set. All species/NPCs see one immediate diagonal between two trees, not a longer corridor or mixed corner.
- Bear adjacent Grab uses the berry/acorn/mushroom/Rabbit allowlist. Deer is landing-only; Moose is not Bear food. Rival planning/reservations match execution.
- Immutable historical Apex route replay is isolated behind `createEngine(...,{historicalApex:true})`; never used by current play or generation acceptance.

See THICKET.md / APEX.md for historical launch behavior and the dated correction summaries.
