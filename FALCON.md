# Playable Falcon — v17

Updated: 2026-12-30

Fifteen immediately available animals; no animal-unlock or starter change. Falcon uses supplied art and existing pickup audio, no hunger or new assets/sounds. Historical v1–v16 generation stays frozen; every other v17 species delegates exact v16 generation.

## Flight and controls
- Stopped: one cardinal square. After cardinal: same direction one/two squares, or either adjacent diagonal one square. After diagonal: same diagonal one square, diagonal then adjacent cardinal (two squares), or adjacent cardinal one square. Last segment sets heading.
- Stop spends one turn and is available only after a one-square flight. No reversal or immediate stopping after two squares; first fly one square. Stopped Wait is ordinary. If every route is temporarily blocked, Hold course advances the world without changing momentum; it is not a free brake.
- Unobstructed square sight4. Fly across interior rocks/trees; land on interior ground/grass/rock or an exit, never a tree. No boundary-rock crossing or intermediate exit. Two-square destinations must leave a geometrically legal one-square continuation, except a final exit.
- Tap a numbered landing for direct flight; 1/2 shows path length. Arrows/WASD fly one cardinal square; Q/E/Z/C choose a legal diagonal. Shift+cardinal selects a two-square route ending with that cardinal segment, including diagonal bends. Space stops only when legal, otherwise uses allowed Wait/Hold. Swipes select one cardinal flight. Invalid input never spends a turn.
- Optional Preview costs no turn: tap Preview, choose a landing, inspect its path and conditional arc, then Fly. Escape/Cancel clears it; accepted actions/reload clear it too. Touch, keyboard and assistive buttons use the same engine choices. Accessible labels describe route, committed catches and arc order. No persistent instruction panel or extra help icon.

## Capture and other animals
- Capture eligible prey on transit and landing before the committed NPC resolution. If either path cell captures, suppress the arc; maximum two meals, only one on each occupied path cell.
- Otherwise capture at most one prey from the destination-only arc: direct, then left, then right. No intermediate-cell arc. Capture identities and permissions are committed before action; interruption cannot acquire a new arc target.
- Foods: Mouse30, grounded Squirrel30, Rabbit45, exposed Snake25, exposed Owl60. Owls on trees and climbed Squirrels remain protected. Concealed Snakes remain physically protected even after player discovery; may be overflown, never landed on. A concealed landing obstruction can shorten the route to the preceding legal landing, without retargeting or a free momentum reset.
- Owl prey flies one cardinal step on three of four opportunities, sees unobstructed4, seeks tree refuge when threatened and stays sheltered while threatened. Squirrels can climb from trees; Snake Ambush, Rabbit Bound and existing committed prey/collision rules remain. No blanket NPC diet/ability expansion.
- Bobcat competitors share mice/grounded Squirrels/Rabbits, block player transit/landing and give no loot. Counts retain0 at difficulties1–2,1 at3–7,2 at8–12,3 thereafter. No invented Falcon predator; all its maps have zero player predators.
- NPC-eaten prey retains the original identity/kind/value in the three-world-turn offscreen return ledger. Player-collected prey never returns. Living + pending + collected equals original food; actor and food accounting remain separate. Existing pre-action-visible-predator safety remains in force.

## Generation, persistence, progression
- `falcon-generator.ts` wraps the v16 Owl terrain/food-slot budget and tree themes. Reassign slots in Mouse/Squirrel/Rabbit/Snake/Owl cycles; no extra forage or protected food. Base14×20 and ten prey, area scaling unchanged. Bobcats reuse the existing rival positions/count curve. New IDs identify v17 Falcon; ceilings use actual new species values, not Owl's budget.
- Saved `flight {heading,steps}` validates legal unit headings,0/1/2 lengths, stopped/null consistency, first-turn restrictions and final-cardinal two-step headings. Falcon requires v17; other animals reject flight fields. Strict shelter positions, concealment, score/tally, return ledgers, receipts and independent level/star records remain.
- Retry/new trail resets momentum, current food and NPCs; completed receipts survive. Three sequential maps N/N+1/N+2, independent levels1–98, free exits and final-only homecoming. Supplied adult/three-baby family faces inward; receipt includes all five foods. Zero-score completion still advances normally.
- `falcon-certificate.ts` finds a bounded terrain/momentum escape route and replays real engine actions with committed NPCs. Preparation still allows at most eight distinct-seed attempts, no score screening or artificial resources. Tests cover full trips1/25/98 including map100 and exact reload after every action.

## Evidence limits
Automated route, save, native-worker, all-three-engine control, phone-layout/accessibility and homecoming tests are correctness evidence. They do not establish physical-phone performance, human balance, universal Gold/full clears or difficulty ordering. Initial controls, Owl60 and food mix/rival pool are bounded tuning defaults, not an expansion of the approved food web.
