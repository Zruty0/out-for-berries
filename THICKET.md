# Thicket animals — v12

Phase 4, authorized overnight; initial delegated tuning, not human balance calibration.
`woodland-thicket-v1` adds Hedgehog, Badger and Moose. Twelve immediately selectable animals; no unlock graph, hunger, playable Falcon or Bear in this stage. Earlier nine modes delegate byte-for-byte to v11; authored/v1–v11 maps, prices and receipts remain frozen.

## Current playtest corrections (2026-12-30)

Curl now protects SIX accepted resolutions including activation, followed by one ordinary recovery opportunity. NPC Hedgehogs share this window; saved shorter pending windows finish normally. Non-counter predators drop protected player pursuit and patrol; Fox waits and Badger retains its committed unroll counter. The three-turn timing below is historical v12 behavior, not current play.

Player Daze now unrolls Hedgehog prey immediately into a legal next-move capture. There is no intervening Wait requirement. The exact legacy pending Daze journal is validated before removing only its old capture gate; unrelated committed plans and NPC Badger unroll protection remain unchanged.

Charge suppresses the impact resolution AND the next accepted world action. A normal opportunity follows before that identity can be stunned again. This supersedes the impact-only historical timing below; stunned actors cannot feed, strike or activate Curl.

Visible Daze/Charge victims now show a small two-bar skip-turn marker and accessible “stunned; skips next turn” text, including beetles and competitors. This is a stun-only exception, not a role badge: no marker for cadence, fear, recovery, fog or concealed ambushers; competitors still have no ?/!.

Daze/Charge legal targets now have default yellow outlines and full-cell pointer/Enter/Space controls, taking precedence over ordinary moves on that cell. Optional F/button filtering remains free. Daze cooldown immediately restores ordinary legal pickup controls. Distract/Bound/Vault are unchanged.

## Generation and food

| Player | Terrain/slot source | Base inventory / raw value | Predators | Competitors |
|---|---|---|---|---|
| Hedgehog | Mouse, 12×16 | 5 beetles25, 5 earthworms10, 4 caterpillars15 = 235 | Fox65%, Badger35% | Mouse70%, Hedgehog30% |
| Badger | Fox, 14×20 | 2 each earthworms10, beetles25, berries10, mice30, hedgehogs35 = 220 | Wolf100% | Raccoon40%, Fox30%, Badger30% |
| Moose | Deer/Rabbit, 12×16 | 20 shoots3, 16 budding twigs4, 6 leaves6 = 160 | Wolf100% | Deer60%, Moose40% |

- Hedgehog/Badger cycle their source map's area-scaled total slots through the listed diet order (Hedgehog: beetle/worm/caterpillar; Badger: worm/beetle/berry/mouse/hedgehog). Original source geometry and reachable food positions are retained. Worms/caterpillars are finite stationary pickups; beetles keep their unaware alternate-turn wander. No Mouse-only forage is generated for Hedgehog competitors.
- Moose replaces clover with **distinct `twigs`**, not a merged leaf diet. Both leaves and twigs use the supplied leafy branch art, presentation only. Moose forage remains finite, grass-only and area-scaled like Deer.
- Dimensions grow +2/+2 every five map difficulties. Only d1 is peaceful. Predator totals thereafter follow source profiles: Hedgehog/Moose `1+floor((d−1)/3)`, Badger `floor((d+1)/3)`. Competitors0 at d1–2,1 at3–7,2 at8–12,3 at13+. Independent weighted draws with replacement, separate seeded stream; no species tiers or guaranteed mixture.
- These new-mode pools/counts/food values/density are delegated starting defaults, not earlier individually confirmed balance. Existing pools are not reweighted. No Bear predation on Moose. Wolf may hunt Badger/Moose competitors; Fox/Badger may hunt Hedgehogs only where those actors actually occur.
- Standard three maps at N/N+1/N+2, eight bounded structural/actual-engine escape attempts, optional food and free exits. Certificates are escape-only, never a full-clear guarantee. Per-map score weights, ceilings, fixed death penalties, independent levels/receipts/stars remain unchanged.

## Historical v12 launch timing (superseded by current corrections above)

All timers use saved absolute world-turn numbers, not redraws or wall time. Invalid input, free selection/cancellation and reload never advance them. Retry/new map clears local effects.

### Hedgehog / Curl
- One cardinal step normally; ordinary occluded sight3. No Hide/Climb/diagonals/hunger.
- At input T, Curl spends action T+1 and protects during T+1,T+2,T+3. It automatically ends after T+3; one ordinary action opportunity T+4 is required before reuse. No movement while curled. Wait advances the world normally. Manual Unroll spends a vulnerable turn and does not shorten the original recovery deadline.
- Fox keeps pursuing/waiting, never enters the protected player cell. An already committed incoming capture is cancelled on Curl activation; stopped followers cannot overlap it.
- NPC Hedgehogs use the same three-turn protection/recovery when locally threatened, with saved windows and advertised stationary plans. Prey can still be captured before a not-yet-active Curl, because player pickup precedes NPC activation.
- NPC Badger uses ordinary ground sight4/one spotting pause and one-step three-of-four cadence; its necessary counter is an **adjacent, committed unroll action instead of movement/attack**. It can unroll a Hedgehog player/quarry; Badger competitors can unroll edible Hedgehog prey. All hunters are barred from capture in that resolution. The next player/world action is vulnerable. Pre-action player visibility remains required for a forced player unroll; no player stun/fear kit is automatically granted to NPC Badgers.

### Badger / Daze
- Cardinal1, ordinary sight3. Diet only the five foods above; no Hide/Climb/hunger.
- One currently visible animal within square radius3, including a competitor, beetle or predator. Concealed animals remain excluded. Zero world turns. Button/F selects, Escape/toggle cancels freely; pointer/Enter/Space chooses the full-cell target.
- Input T Daze suppresses the target's movement **and attacks/feeding/abilities** on world action T+1. Daze is unavailable at input T+1, available at input T+2. Each target also rejects a new stun until it has received its normal action opportunity T+2 (its natural cadence/rest still applies).
- Two Dazes on the same identity at T and U with `U−T ≤ 4` cause fear through the next ten actions (`fearUntil=U+10`, cleared after that action). Fear chooses legal steps away from the Badger, respecting ordinary forced rests; no teleport or forced movement of the player. A later eligible hit may refresh fear under the same four-turn rule.
- Daze immediately removes a curled Hedgehog's pose, but its cell remains inedible until **one intervening world action finishes**. Daze+immediate Move/collection is rejected, with no score/turn/recharge. After that action it can be captured normally before its next NPC plan executes.
- Saved target/role plus a bounded pre-effect journal reproduce the already committed unrelated predator/prey/competitor plans. Only the target is overridden; execution may cancel collisions, never retarget followers. Save validation checks ranges, roles, journal/effect agreement, cooldowns, identity and conservation.

### Moose / Charge
- Cardinal1, always Tall: square sight3 through rocks, not trees/opaque tree corners; not Squirrel/Owl vision. No Hide/Climb/hunger.
- Visible animal 1–2 straight cardinal cells away, clear passable approach with no intermediate exit/actor. Cannot strike into rocks, through obstacles or climbed refuges. Button/F selects; cancel/toggle is free. Charge costs one world action.
- Push exactly one cell behind the target if that cell is passable, non-exit and unoccupied. No chain pushes. On success the Moose advances into the target's former cell; when blocked it stops immediately short. Never player/target overlap.
- Stun for the resolving world turn whether pushed or blocked. Another Charge/Daze cannot stun that identity again until one ordinary action opportunity has passed. Even a cornered target is not indefinitely stunlockable.
- Competitors remain non-food. The struck animal never awards food/points; ordinary plant pickups on the traversed approach/landing still collect normally. Only the existing quiet footstep on successful movement, replaced by crunch for a plant pickup; no attack sound. Target horizontal movement updates facing; blocked movement preserves it. Other committed plans can stop for changed occupancy, not retarget.

## Presentation, persistence and conservation
- Supplied originals copied unchanged: `hedgehog.webp` (normal + curled), `badger.webp`, `moose.webp`, and `hedgehog-foods.webp` (original `3 hedgehog foods.webp`). Crops in `sprite-art.ts` use existing disconnected-dust cleanup, progressive cached downsampling and facing. Hedgehog/Badger beetles use the supplied new sheet without replacing the older beetle original. Vector fallbacks remain.
- Twelve icon choices in four columns keep Go visible at320×568. New modes have matching player/NPC/family sprites; parent faces right, babies left. Curl has its supplied ball pose and accessible state. Stopped animals have no movement arrow. Competitors still have no awareness/status icons or role badges; accessible labels identify their role.
- Optional, bounded actor effects: `stunUntil`, `recoverUntil`, `dazeHitTurn`, `fearUntil`, `curlUntil`, `curlReadyTurn`, `captureAfter`; player Daze adds `dazeReadyTurn` and the pending `dazed` journal. V12 minimum for these species/effects; old saves remain valid without them.
- V11 generic food-return identity/kind/value ledger includes worms, caterpillars, Hedgehogs and twigs. NPC meals remain silent/unrewarded. Eaten competitors stay removed, queued food survives eater death, player-collected identities never return. Retry restores original actors/inventory; map transition preserves receipts and resets effects.
- Only existing supplied crunch/quiet footsteps; no new audio/music, outside assets, global volume change or synthesized effects. Browser tests retain shared test-only audio muting.

## Local stage evidence (2026-12-30 Pacific)
- Production build and all **681 unit tests** pass (31 files, including 60 new cases); final unit log `04-unit-release.log`, final build in `04-release.log`, exit0. Three new modes have complete actual-engine escape/receipt/save journeys at levels1,13,98 (last map100), not full-clear certificates.
- Focused thicket/competitors browser **102 passed**, all three engines, silent/workers2/retries0 (`04-browser-complete.log`). After the final pending-journal validation check, rebuilt and reran every new browser case: **60 passed** (`04-release.log`), exit0.
- Broader prior regression run: **261 passed,12 existing skips,9 new family-fixture failures** (`04-browser-final.log`). The failures were an exact accessible-name mismatch (`New trail` versus `New trail →`); all assertions retained and those cases passed in both final focused runs. Earlier first-run family draw-order expectation was corrected to match the existing babies-first/parent-last canvas draw order. Initial current-version/choice-count expectations were updated, not historical fixtures. Visual review also caught and fixed the new modes' homecoming receipt dispatch.
- Inspected actual Chromium/WebKit320 chooser, food, Curl/Daze/Charge and family screenshots in `.local/overnight-2026-12-29/04-art/`; Go remains visible, art is complete/clean, competitors have no status badges, and homecomings show the correct diet totals and inward-facing family.
- No push/deployment in this stage. Full strict browser suite, CI/Pages and actual-live verification belong to the final integrated stage; physical-phone/human balance testing remains open.
