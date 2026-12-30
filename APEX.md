# Wolf / Bear — frozen v13 woodland-apex-v1

**Current v14 balance and gauge: see PLAYTEST-V14.md.** The launch profile, raw-refill ledger and generation/evidence below remain historical v13 semantics, not fresh-trip tuning.

Phase 05, authorized overnight; initial defaults chosen 2026-12-30 Pacific. Local implementation, not yet published. Final integrated release remains a separate stage. Fourteen immediately selectable animals; Falcon is still NPC-only. No new audio, unlock graph or roster expansion.

## Current playtest corrections (2026-12-30)

Wolf paths now use one FIXED pre-action visible set: every traversed cell must already be visible, including Hungry second cells. Remembered fog and mid-action reveals never authorize travel. Every species/NPC shares an immediate one-tile diagonal sight peek between TWO trees; not mixed/rock corners or farther corridors. Existing Tall/Owl/Squirrel/Squeeze exceptions remain. Old saves migrate only this newly visible tree corner. Immutable offline v13 witnesses use the explicit `createEngine(...,{historicalApex:true})` replay option, never live gameplay or fresh certification.

Bear adjacent/diagonal Grab is now explicitly limited to berry/acorn/mushroom/Rabbit. Deer remains food only on actual landing; Moose is still NOT Bear food. Rival Bear uses the same allowlist in both meal reservations and execution; Raccoon is unchanged. Historical all-animal Grab below describes v13 launch behavior only, isolated for immutable offline replay.

## Versioning and population
- Authored and generated v1–v12 maps/prices/receipts remain frozen. V13 delegates eleven older modes exactly to v12. Only Deer changes: same terrain, inventory, counts and competitor pool, but predator slots draw Wolf75/Bear25 from every non-peaceful map. Map1 alone has no predators/competitors. No Bear-on-Moose, Badger or Wolf inferred.
- Wolf uses the Fox terrain/area-scaled food slot budget; Bear uses Squirrel's. Each ordered slot cycles through the new mode's foods. No new geometry, protected food patches or competitor-only food. Profile predator count is zero for both apex modes.
- Wolf diet: Rabbit45, Deer60, Moose90. Base10 slots: Rabbit4/Deer3/Moose3, 630 raw points. Bear: berry10/acorn10/mushroom20/Rabbit45/Deer60. Uses Squirrel inventory total, cyclically allocated across those five foods; seed-independent counts/ceilings are in `apexInventory`.
- Wolf competitors: Bobcat45/Fox35/Wolf20. Bear: Raccoon45/Squirrel30/Bear25. Deer is Bear food, never its competitor. Existing rival count curve0 at map1–2,1 at3–7,2 at8–12,3 thereafter. Independent weighted draws with replacement. No invented player predators for either mode.
- All NPC meals preserve the original food identity/kind/value in the shared three-turn, off-screen reachable/free-site return ledger. No score, sound or reserve refill for NPC meals; player pickups never return. Existing permanent non-food removal ledgers and occupancy remain.

## Wolf movement and food escapes
- All eight unit directions are always legal in non-empty hunger states, subject to ordinary passability and BOTH orthogonal corner cells being traversable/unblocked. Never cut rock, competitor, protected-prey or predator corners.
- Sated moves one cell per accepted turn. Hungry follows up to TWO consecutive ordinary cells in the selected direction, cardinal or diagonal; never jumps. Stop at obstruction, a predator or the first exit. Landing/path food is collected once, before NPC resolution. The action's speed is fixed before input: feeding on the first cell does not cancel its second step.
- Existing pre-action visibility capture rule applies to every segment: an unseen predator stops the player before its cell, spending one turn without remote pickups; discovering it en route does not authorize capture that turn.
- Only in playable Wolf mode, its food animals rest on every sixth world action. Rabbit still Bounds and Deer still Vaults, but each special is followed by a stationary recovery action in this mode, offsetting its extra distance. The sixth-turn rest does not discharge an overlapping post-special recovery: that recovery remains pending for the next action. Otherwise repeated Bound could exactly tie normal Wolf speed. Deer then completes its ordinary three-turn saved Vault recovery. Sustained ordinary pursuit is therefore faster than food prey; this is not a guarantee of capture through terrain or indefinitely returning food. Other modes keep their exact prior cadence/Bound recovery.
- Deer/Moose prey perceive at Tall square radius3, through rocks but not trees; ordinary cardinal fleeing/roaming. Deer can Vault one unoccupied interior rock onto free ground/tree, saving vaultRest3. Moose has no NPC Charge. Rabbit keeps its native ground/tree/obstacle restrictions.
- Map highlights show traversed cells; full-cell direction controls sit at the exact landing and describe every path cell accessibly. Arrows/WASD and Q/E/Z/C cover keyboard directions; taps/Enter/Space use the same paths. No separate ability or arming state.

## Bear and NPC Bear
- Player Bear walks one cardinal cell and is always Tall radius3 through rocks, not trees. No Climb/Hide.
- After a successful step, collect ALL eligible landing and eight-neighbor food/prey before NPC resolution. Wait never gathers. No rock, predator, competitor or protected/climbed-refuge reach; diagonal Grab requires both orthogonal corner cells to be traversable and unblocked. Existing visibility/concealment checks still apply to animals.
- NPC Bear predator: one cardinal step, rest every third accepted action, normal first-sighting warning pause, Tall square sight3, existing ground pathfinding/memory/patrol/commitment and pre-action capture safety. Explicit quarry Rabbit/Deer only; no NPC hunger. Historical Wolf cadence/refuges unchanged.
- Bear rival uses ordinary cardinal foraging and the same eight-neighbor/corner Grab; Tall3, no hunger. Wolf rival uses ordinary cardinal local foraging (no automatic player diagonal/speed/hunger parity). Raccoon and Squirrel rivals retain existing traits. No rival ?/! or status badges.

## Hunger and turn order
Both new modes initially share conservative, finite constants; independent of difficulty and score multipliers:

| Setting | Value |
|---|---:|
| Initial provision | 360 reserve, **zero earned score** |
| Capacity | 480 |
| Sated | reserve ≥120 |
| Hungry | reserve1–119 |
| Empty | reserve0: immediate loss |
| Drain / metabolic expense | 1 per accepted world turn |
| Refill | 1 reserve per map-owned raw food point |

1. Validate action; derive commitments and capture permission before input.
2. Traverse/collect (including all path/Grab food). Refill immediately, capping at480 and journaling discarded overflow.
3. Drain exactly one reserve and add one metabolic expense. Thus reserve1 can survive a pickup; reserve1 without food dies on that action, including on an exit. No grace action at zero.
4. If alive on an exit, settle its receipt BEFORE NPC resolution. Otherwise resolve ordinary committed NPCs and food returns. Free/invalid inputs, targeting, redraw, reload, menus and wall-clock time never drain.

Reserve carries across maps. Each map stores entry reserve. Retry restores that entry, original food/actors and zero current-map expense, never a failed attempt's gained/lost reserve. Prior receipts/expenses and fixed failed-attempt death penalties survive. No free score for provisions/refill or NPC returns.

## Gross, net and outcomes
- `levelScore`, tallies and receipt `score` remain **gross gathered food**. Hunger ledger stores `entry`, `reserve`, `expense`, `overflow`; exact invariant: reserve = entry + gross − expense − overflow. Validate bounds, turn count, receipt carry, ending and cross-species/version restrictions. No unrelated old save migration.
- Live/between net score = unweighted gross − successful/current metabolic expenses − fixed death penalties. Final net = sum of each map's gross × its original1.025 map-difficulty weighting − successful-map metabolic expenses − fixed10 per death; round once. Metabolic expense is unweighted and deducted ONCE. Failed-attempt food and expense are both discarded; the fixed death penalty is retained, matching existing retry semantics.
- Grade uses gross weighted food minus the existing fixed death penalties, before display rounding; metabolic expense does NOT reduce food-earned qualification. Other species have zero expense and unchanged scores/grades.
- Sated Bear and Wolf: ordinary `won`. Hungry Wolf: still `won` and advances, but Gold→Silver→Bronze→zero, exactly one grade down, no Bronze floor. Completion is persisted independently of medal; reload and blocked-storage session recovery preserve zero-star advancement.
- Hungry Bear: distinct `home-hungry` non-victory homecoming, with receipts/family/net score but no medal/best/advancement. Empty: `caught` + `deathCause:'starvation'`, immediate retry screen, not hungry homecoming or ordinary predator capture. Exits are never hunger-gated.
- UI shows concise Sated/Hungry reserve, a warning when Hungry, and net **Score** (not a negative “Foraged” count). No score formulas/threshold explanations in normal play.

## Generation evidence and honest limits
`prepareTrip` uses at most eight deterministic structural attempts. Wolf/Bear require `certifyApex`, not the exit-only certificate: a bounded real-engine food/exit witness with carry, drain, saturation, moving food, competitors, returns and ending rules enabled. At most8×width×height actions per map. It seeks food when reserve falls below120 plus remaining-map dimension allowances, otherwise heads for an exit. Failed/blocked proofs remain uncertified; no food patches or runtime statistical/grade screening. Cancellation/cross-tab protection stays in FreshTrips. This omniscient verifier is not a human player model or a full-clear guarantee.

`node tools/apex-evidence.mjs` retains ALL five fixed representative samples in `calibration/apex/representative-routes.json`, including executable actions. Food-fraction targets are OFFLINE ONLY. Fixed seeds835111/835222/835333, not selected after failures:

| Mode/level | Gross target | Turns | Gross collected | Final reserve | Net score | Outcome |
|---|---:|---:|---:|---:|---:|---|
| Wolf1 |30% per map|80|750|469|690|Sated / Bronze|
| Wolf25 |30%|166|1515|449|2647|Sated / Bronze|
| Bear25 |95%|508|3260|456|5543|Sated / Gold|
| Bear50 |95%|720|6695|478|22327|Sated / Gold|
| Bear98 |95%|1884|16325|441|181712|Sated / Gold|

High-level Bear Gold+Sated is therefore attainable in these actual-engine witnesses despite positive metabolic expense. No universal attainability, difficulty ordering, human calibration, physical-phone performance or easy/hard claim follows. Conserved food may remain inaccessible; waiting/chasing can still starve. These conservative reserve/refill constants deliberately leave human balance decisions to Pete.

## Art / verification
Supplied `bear.webp` is preserved byte-for-byte (SHA256 e1da632c2ecbc81eb2cf63adc089e50e7c209cca75370844ab0d22c16c1e5bab), using the existing silhouette crop, cleanup/downsample/cache/facing/fallback pipeline. Wolf/Deer/Moose/Rabbit originals stay unchanged. Five-column fourteen-icon chooser retains44px+ targets and visible Go at320×568. Families face inward. Only supplied crunch and quiet footstep remain; no new music/effects, host-volume changes or production mute.

Unit coverage includes hunger/order boundaries, cap/ledger corruption, carry/retry, all outcomes/zero-star advancement, raw-vs-net grades, returns, path/corner/Grab/refuge safety, mode-only prey cadence, NPC Bear, frozen maps, full native journeys through map100 and replay of all five offline witnesses. Browser coverage uses shared silent fixtures, Chromium/WebKit phones and Firefox desktop, two workers/no retries, native workers, exact touch/keyboard paths, receipts/endings/reload/concurrency and supplied-art320px screenshots. Final whole-suite CI/Pages/live verification belongs to the following release stage.

Local stage acceptance: final production build and all744 unit tests (32 files) passed. Broad focused apex/thicket/competitors/rockland run passed212 with4 existing platform skips; after the last Wolf recovery-overlap correction, rebuilt Apex tests passed all63 across the three engines. All browser runs silent/two workers/no retries. Final five fixed offline witnesses regenerated and replay-tested; Bear results unchanged. Chromium/WebKit320 chooser, Wolf path, Bear Grab/family/non-victory and NPC Bear screenshots inspected. Logs and57 final supplied-art screenshots are under `.local/overnight-2026-12-29/05-*`. Earlier stale current-version assertions and two new fixture mistakes were corrected without dropping historical assertions. No push/deployment or full-suite/CI claim.
