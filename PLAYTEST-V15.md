# Second playtest corrections — v15

Updated: 2026-12-30

## Current rules

- **Curl:** ready at `3/3`; activation protects that world resolution plus five more. `Uncurl` shows `5/5` down to `0/5`. The zero endpoint remains visible but grants no extra protection; Uncurl or the next Wait ends it. Uncurl costs a vulnerable action and starts at `0/3`; three subsequent accepted uncurled turns recharge it. Invalid input, previews and reload do not recharge it. NPC Hedgehog windows are unchanged. Saved `curlCharge` is bounded and required on fresh v15 Hedgehog saves; older valid windows remain compatible.
- **Directional controls:** WASD, arrows and swipes activate the same legal adjacent-cell target as a click. Daze/Charge take priority over walking. Cooldown/invalid targets never fall through into an illegal ability. Explicit two-cell Charge targets remain clickable; a direction key means the adjacent square, not an invented two-cell strike.
- **Daze:** only visible north/south/east/west neighbors. Free action, cooldown, stun/fear and immediate unroll/capture behavior remain unchanged. Valid pending old radius-three journals can still finish after reload; they do not authorize new distant Daze actions.
- **Wolf:** one currently visible neighboring cell per move, cardinal or diagonal, with existing corner restrictions. No two-cell movement bonus. Sated NPCs skip every sixth world resolution; Hungry NPCs skip every other resolution. This applies to prey, beetles, rivals and predators, not just food animals. A saved `npcTurn` counts actual NPC opportunities, so skipped resolutions cannot discharge Bound/Vault recovery or accidentally synchronize away an animal's ordinary rests. Hunger, score expense and off-screen food-return delay still count accepted player/world turns. Preview and execution use pre-action hunger and the same phase. New v15 clocks are required and bounded; old saves without clocks initialize on their next action.
- **Highlights/intent:** Wolf movement and keyboard focus are pale blue, not yellow attack targets. Default Daze/Charge and selected Fox Distract targets use Pounce's rounded gold outline, fill and arrow treatment. Hunting remains `!`; prey detecting the player show fleeing `»`, with corresponding accessible descriptions. Ordinary rests do not gain stun markers or rival badges; hidden actors remain hidden.
- **Snake Hide:** at Chebyshev/grid distance three or greater, predators cannot see a hidden Snake even if they previously observed its square. Nearby observed detection, Raccoon sniff, terrain occlusion, committed plans and pre-action capture safety remain. This does not erase remembered locations or grant global immunity.

## New apex maps only

`followup-generator.ts` wraps frozen v14 generation. Other twelve modes keep their exact v14 maps. Wolf/Bear retain existing geometry, total food slots and competitor counts. Only Wolves/Bears are rivals, independently drawn with replacement at 50/50, from the existing seeded stream split. They share player food; no new NPC-only items or neutral roles.

- Wolf food cycles Rabbit / Deer / Moose / Fox / Bobcat.
- Bear food cycles berry / acorn / mushroom / Rabbit / Deer / Squirrel / Raccoon.
- New food points: Fox45, Bobcat60, Raccoon45; Squirrel remains30. Wolf nutrition Fox35/Bobcat45; Bear Squirrel20/Raccoon35. Initial Hungry75, capacity200, Sated100, drain3 and score expense1 remain unchanged.
- Bear may collect grounded Squirrel on landing or eligible adjacent Grab. Climbed Squirrel blocks both; being on a tree is not itself a completed climb. Large prey remain landing-only. Player-collected prey never return; NPC food returns preserve their new kinds/identities/value, with separate permanent-rival ledgers.
- Existing v1–v14 maps, inventories, earned values and receipts are not rewritten. Start a fresh trip for the new apex roster. Compatible movement/ability/UI/Hide corrections apply to resumed games.
- Score ceilings and receipts include new kinds. New prey reuse supplied art; no new sound, asset source, playable animal or unlock graph.

## Evidence and verification

- Immutable v13/v14 evidence files are unchanged. `historicalApex` and `historicalPlaytest` are explicit offline trace-replay switches, never normal gameplay or fresh generation. Current preparation uses the actual current engine and a bounded food/exit witness, not a difficulty or universal Gold/full-clear guarantee.
- New regression suites: `tests/unit/playtest-followup.test.ts`, `tests/unit/apex-followup.test.ts`, `tests/browser/playtest-followup.spec.ts`, `tests/browser/apex-followup.spec.ts`. Fresh apex integration witnesses exercise levels1/25/98, all three maps, hunger/carry/retry, score ceilings and save conservation.
- Tests run locally, silent browsers/two workers/zero retries. Dedicated audio suites remain deferred, runtime audio unchanged. Actions builds/deploys only. Physical-phone performance and human balance remain unverified.
