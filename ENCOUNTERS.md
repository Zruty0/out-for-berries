# Weighted encounters — v11

`woodland-competitors-v1` wraps v10; authored/v1–v10 construction, prices and receipts remain frozen. Nine playable modes, no new art/audio/unlocks. This is initial human-play tuning, not difficulty calibration.

## Current v14 corrections
See PLAYTEST-V14.md: fresh Hedgehog pool Wolf60/Fox20/Badger20, frozen v12/v13 pools; NPC Wolf explicitly hunts exposed Hedgehog and patrols while it is curled. Playable Wolf diet is unchanged. Bear rival adjacent meals exclude Deer; landing capture remains. Visible stunned competitors now have a skip-turn symbol only, never ?/! or role badges.

## Historical v13 integration (current corrections above)
APEX.md adds explicit Wolf/Bear diets/rivals, apex predator-free modes and only Deer's approved Wolf75/Bear25 pool. NPC Bear has Tall sight3 and cardinal/rest3 ground hunting of Rabbit/Deer, no hunger or inferred Moose/Badger/Wolf diet. Bear rival has eight-neighbor all-food Grab/corner safety, Wolf rival ordinary cardinal foraging without player speed/diagonal parity. Wolf-mode food prey rest every6 and after Bound/Vault; no cadence change in any other mode. Hunger expense/returns stay separate: NPC food never refills player reserve. Frozen v1–v12 map/pool/price semantics and all prior refuge/commitment/ledger rules remain.

## V12 integration
THICKET.md adds only the new Hedgehog/Badger/Moose mode entries, explicit diets and required NPC Curl/Badger unroll interactions. Daze and Charge accept competitors without edibility or status-icon exceptions; saved stun/recovery windows prevent stunlock. No old pool reweighting. Existing nine v12 modes delegate exact v11 construction below. Wolf now has explicit Badger/Moose quarry entries and Fox/Badger Hedgehog entries, only used where the new-mode actors occur.

## Generation
- Level N still contains map difficulties N/N+1/N+2. Only d1 is predator-/competitor-free. Thereafter retain each v10 predator count curve.
- Competitors: d1–2 zero, d3–7 one, d8–12 two, d13+ three.
- `encounter-rules.ts` contains reviewed weighted pools, diets and directed predation. Independent draws with replacement use a separate seeded encounter stream; no species thresholds or guaranteed mixture. Original food/terrain/placement/prices remain unchanged. Rivals use ordinary unoccupied reachable ground, not exclusion zones or reserved food patches.
- Bounded worker preparation retains eight structural attempts. V11 escape witnesses route through the actual engine around current occupants/committed threats, at most `4*(width+height)` actions per map; Rabbit uses legal Bound segments. No score/difficulty screening, no universal full-clear claim.

## Roles and AI
- Competitors neither attack nor feed the player; they block walking/Squeeze/Bound/Vault/Pounce/Swoop/Grab. They accept saved `actor:'competitor'` Distract. This explicit role also supports later Daze/Charge integration, not implemented here.
- Pre-input plans: player action/pickup first, predators, competitors, food prey, delayed returns. Plans can cancel when a victim disappears or a cell becomes occupied; never retarget during execution. Distract changes only its target; other plans can cancel, not choose a new target.
- Rivals evade locally perceived eligible predators, otherwise seek visible shared food, otherwise roam. Cardinal walk1; Snake alternate turns plus shared saved Ambush; Owl/Raccoon rest every fourth turn. Owl flies across interior obstacles (no NPC Swoop); Squirrel climbs/descends a tree; Rabbit clear straight Bound then ordinary recovery; Deer rock-only Vault then three ordinary turns; Bobcat interior-rock travel, small-prey concealment and Wolf refuge. NPC Raccoon makes cardinal all-food Grab after movement, no Climb. Playable Raccoon separately gains tree Climb on v9+ saves; no automatic NPC parity. No player Pounce/Squeeze/Distract automatically granted to NPCs.
- Rival sight3 with terrain occlusion; Deer/on-rock Bobcat ignore rocks, not trees. Owl radius4 unobstructed, climbed Squirrel radius5 unobstructed. Food animals detect nearby edible rivals but never concealed snakes/rock-perched Bobcats. Beetles remain unaware.
- Predators preserve native cadence/sight/movement and player visibility-safe capture. Visible eligible quarry is chosen with current-identity preference, otherwise nearest quarry closer than a detected player; lost rival contacts return to ordinary patrol rather than tracking unseen food. Falcons retain their flight/capture choice rules and identity-frozen meal candidates.
- Player Raccoon tree refuge (Tall radius3 through rocks, not trees) resolves before Wolf movement; no perched walking/Grab. Wolves skip occupied tree patrol sites, clear player pursuit and patrol normally. Protected Raccoon/Bobcat players are excluded from v11 quarry competition, not independent NPC hunts or already committed NPC meals. Descent restores normal vulnerability. No map/version change.
- Predator diets are explicit: Snake mouse/lizard; Raccoon mouse/snake; Fox mouse/squirrel/rabbit/snake/lizard; Owl those same small prey; Falcon those small prey plus Owl; Wolf rabbit/deer/fox/raccoon/bobcat, with existing refuges. Predator-vs-predator is restricted to Rabbit-map Wolf eating Fox. A Fox cannot hunt adult Deer; ineligible rivals are not universal lures.
- Supplied sprites and faint movement arrows; no competitor awareness marks or role badges. Accessible observations identify the role; climb/rock refuge bars remain. No new sound; NPC meals never trigger pickups/points.

## Conservation and saves
- V11 `foodReturns`: original identity/kind/value, ready after three accepted turns, returned after NPC resolution outside current player sight on reachable unoccupied legal terrain. Grass forage stays grass-only. Postpone if no site exists. The queue is independent of its eater and survives eater death. Player pickups never return.
- V1–v10 `preyReturns` remains separate and retains its original behavior.
- Separate `removedCompetitors` and `removedPredators` ledgers permanently remove non-food victims for that map; no loot, respawn or replacement. Retry restores original populations; transition clears all map-local state, retaining receipts.
- Validation checks living + pending + collected per food kind; living + removed per NPC role; identity/category uniqueness; legal relocation, cooldown/ambush fields, target roles, occupancy, score and original inventory ceilings. Current-target identity/role never substitutes for capture permission.
- Later stages must extend the explicit pools/diets/refuges/state validation/renderers with their approved species, preserving v11 map construction. Do not silently widen old diets or generate rival-only food.
