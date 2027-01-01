# NPC Bear threats — v18

Updated: 2026-12-31

## Fresh maps
- Deer: Wolf60 / Bear40; Moose: Wolf75 / Bear25.
- Rabbit: Fox30 / Wolf20 / Owl20 / Falcon20 / Bear10. The extra ten percentage points replace five Fox and five Wolf points.
- Independent weighted draws, not a guaranteed quota on any map. Difficulty1 stays peaceful. Replace kinds, not predator counts/positions/patrols; terrain, food, prices, competitors and score budgets unchanged.
- `bear-generator.ts` delegates to v17 and changes only these three modes' predator kinds/map IDs. The other twelve species are exact v17 delegates. v1–v17 generation/identities/receipts remain frozen; saved trips keep their old draws. No progress reset.
- Preparation certifies the actual v18 maps/engine with the existing eight-attempt/route budget. No difficulty screening or universal survival/full-clear claim.

## Predator Grab
- NPC predator Bears retain Tall sight3, cardinal one-square steps, first-spotting pause and every-third-opportunity rest.
- After a successful committed step, Grab threatens ALL eight reachable neighbors of that landing. Unlike the Falcon arc, it is not limited to one victim and is not suppressed by a landing capture. Predator quarry is Rabbit/Deer/Moose, including the player in those modes. This predator attack is separate from player/food-competitor Bear's unchanged small-food Grab allowlist.
- No stationary/rest/spotting/stun/fear Grab. Cancelled/blocked movement never grabs from the old square. Moose Charge cancels it immediately. Rocks, exits, blocking animals and protected prey block reach; both diagonal corners must be clear. Exits retain their existing escape-before-NPC resolution.
- The plan commits before input and survives reload by derivation. Execution intersects the committed arc with current clearance: it can shrink, never expand or retarget. NPC victim identities are fixed before input; removing one meal cannot open extra reach for another that turn.
- Player capture needs the Bear to have been visible BEFORE input. Remembered terrain and mid-action reveals grant no capture permission. Unseen Grab stops short.
- NPC meals use existing same-identity delayed food returns or permanent competitor removal ledgers; no player score/pickup sound. Food-competitor Bears stay harmless to players and retain their existing gathering behavior; no hunger/diet change for playable Bears.
- Current live rules apply to existing Bear encounters as well as v18. Explicit offline historicalApex/historicalPlaytest modes retain no-Grab replay behavior.

## Presentation and coverage
- Shared Falcon rendering: reddish landing danger, peach dashed outlines for the Grab neighbors, ordinary movement arrow. Hidden Bears/cells do not leak overlays. Accessible observations say Grab/all threatened squares, never Falcon's conditional one-victim/direct-left-right wording.
- `tests/unit/bear-predator.test.ts`, `tests/bear-threat-scenes.ts`, `tests/browser/bear-threat.spec.ts`; affected generation/native-start tests updated to v18, historical fixtures retained. Gameplay sounds and supplied assets unchanged.
