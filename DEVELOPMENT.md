# Development

Current roster/terrain: WOODLAND-ROSTER.md. New trips are v8 woodland-wildlife-v1 (mixed predator kinds and Rabbit/Snake/Lizard prey additions within unchanged inventory totals and budgets). V7 meadow-rabbit-v2 and v6 meadow-rabbit-v1, v5 woodland-squeeze-v1, v4 woodland-roster-v2 (corrected counts), v3 woodland-roster-v1 and v2 direct-v6 stay frozen for saved runs. Six playable animals; no animal unlock mechanics.

## Run

Use Node 24 LTS (see .nvmrc).

```sh
npm ci
npm run dev
```

Local: http://127.0.0.1:5174/out-for-berries/

Static site, no backend, accounts, external fonts, telemetry or runtime dependencies. Only audio: supplied public/audio/crunch.wav (19,440 bytes, mono 48 kHz 16-bit PCM, 0.202 s), unchanged from Crunch Sound.wav; public/audio/footstep.wav (13,388 bytes, stereo 48 kHz 16-bit PCM, 0.0695 s), from Footstep Sound.wav with PCM amplitude multiplied by 0.15 for consistent quiet mobile playback. Original source files are untouched. Preloaded OfflineAudioContext decoding and interactive Web Audio buffer playback; no HTML media seeking/startup, synthesis or music. Vite base path is /out-for-berries/. Production build goes to dist/.

## Verify

```sh
npx playwright install chromium firefox webkit
npm run check
```

Linux first-time browser setup: npx playwright install --with-deps chromium firefox webkit. CI starts a PulseAudio null sink for native Firefox audio output. Windows WebKit omits Web Audio: eight native-audio cases skip locally, but run on Linux CI; the unavailable-audio fallback is tested everywhere.

- **Silent testing:** shared context fixture routes native output through a zero-gain master and mutes HTML media in every tab/frame; Chromium also uses --mute-audio and Firefox media.volume_scale=0. Native decoding/startup/source scheduling stay tested. This is test-only: never mute production clips or Pete's host volume. Use the shared fixture for new browser tests and one-off checks.
- Build: strict TypeScript and Vite production bundle.
- Unit: deterministic engine, map reachability, scoring, sight, hiding, AI, retries, save validation, 12,000-action invariant simulation and 4,000-action committed predator-plan checks, plus 8,000 snake-mode actions checking prey/predator previews, pounce, occupancy, scoring and exact save restoration. Pure gesture/zoom/hit-test tests cover cancellation and multi-touch release. Roaming tests cover persistent 4–8-step goals, broad coverage/no 2×2 loops on all three snake maps, blocked/arrived goals, recent-ground preference, hidden-player independence, unchanged fleeing, old saves and bounded/malformed memory. Reaction tests cover prey stopping at new player landings (all three prey kinds), follower-chain cancellation, pounce/hidden occupancy, unchanged active catches, sniff cadence/range/rocks/memory/save restoration and no extra sounds. Beetles retain movement/collision tests but never perceive/flee the player; rendering checks cover both moving/resting bugs with no awareness marks, arrows or assistive intent text.
- Browser: production build on port 4174; Chromium Android-style touch, WebKit iPhone-style touch, desktop Firefox. Real CDP swipe/pinch on Chromium, real taps on touch contexts, synthetic multi-touch handler checks across all engines; four CDP-only combinations intentionally skip outside Chromium. Includes mandatory fresh icon selection/Go gating, keyboard/touch icon activation, small-screen chooser accessibility, cancel/resume/save replacement protection, both death-screen branches (same-animal current-trail retry versus fresh icon selection/first-trail restart), fatal map-tap compatibility-click suppression so new death/ending buttons cannot activate accidentally, roaming-route reloads, full journeys in both modes, real-touch/keyboard pounces, blocked corners, two-turn charge/reload, automatic food-only targets, immediate Pounce/Swoop buttons (current-target gating, deterministic first choice, multiple targets, touch/Enter/Space and reload), stale-target rejection and ready-target pinch suppression, new-mode accessibility, arrow color/opacity and native sample-only audio. Includes real-touch prey interception, hidden-player sniff detection, canvas instrumentation proving stationary creatures have neither pause glyphs/bars nor movement arrows, reduced-motion animation, full-sight Fit layout checks and pixel equality proving rock neighbors have no movement paint. Audio regressions permit only decoded supplied buffers, prohibit media-player/synthesized playback, and assert one exclusive cue per move, real touch activation, synchronous zero-offset scheduling before deliberately slow saves, no late-cue queue, silent non-moves/endings, failure tolerance, asset hashes and native decoding. These measure application scheduling, not physical speaker/Bluetooth latency.
- UI checks: removed top-right help/panel stays absent; save-replacement confirmation retains modal/keyboard protection and accessibility. Both homecoming families face inward (parent right, babies left) after reload, without changing title/gameplay orientation.
- Sprite checks: supplied asset hashes, separate rock PNGs, original-alpha/crop preservation, matte-edge recovery/highlights/dust, intentional pebbles, actual-movement facing/save validation, DPI-aware smoothing/cache reuse through zoom, all rock variants on each map, stable redraw/reload and dim remembered terrain. Authoring/browser utilities use the shared silent fixture.
- Reports/screenshots: playwright-report/ and test-results/ (ignored).
- These are emulated phone viewports and browser engines, not physical-device certification.

## Direct-generation research

`npm run tune:direct` evaluates unfiltered maps offline; `node tools/direct-stress.mjs` checks construction/escape costs. The frozen direct constructor still resolves saved version-2 trips; later versioned wrappers add woodland formations, corrected totals, Mouse squeeze gaps and now Rabbit meadows without rewriting those maps. See [DIRECT-GENERATOR.md](DIRECT-GENERATOR.md) for evidence, reproduction and known balance limits.

## Deployment

GitHub Actions verifies each main push and pull request. It uploads a tested static build on main. Deployment is gated by repository variable PAGES_ENABLED=true and requires Pages configured for GitHub Actions.

Expected Pages URL: https://zruty0.github.io/out-for-berries/

No deployment should be claimed until the Pages job and public URL have both been checked. A private repository requires an eligible GitHub plan. Changing source visibility requires the owner's approval.

## Structure

- src/game/: deterministic, DOM-free rules, hand-authored maps and validated saves.
- src/game/snake-levels.ts: three hand-authored 14×20 hunting maps; mouse maps remain unchanged in levels.ts.
- src/render.ts: supplied animal/rock art with vector fallbacks, smaller prey, red/blue committed previews and pounce highlights.
- src/sprite-art.ts: source/crop/orientation registry and deterministic decorative rock variants.
- src/sprites.ts / sprite-pixels.ts: one-time alpha cleanup, cached half-size canvases and high-quality DPI-aware sampling; no per-frame preprocessing. Rock art inherits fog opacity and keeps intentional detached pebbles.
- public/sprites/: supplied WebPs plus three split rock PNGs. art-source/rocks.webp retains the original sheet. `npx playwright test --config tools/art.config.ts` regenerates independent crops in ignored .local/rock-splits/ (does not overwrite shipped assets).
- src/view.ts: pure camera geometry, far-cardinal hit testing, zoom bounds and multi-touch lifecycle. Mouse's eligible adjacent squeeze taps/buttons use the engine's shared canMove/squeezePeek rules; no general diagonal auto-walking.
- src/main.ts: screens, touch/keyboard controls, persistence.
- src/sounds.ts: exclusive pickup/step selection, offline preload/decode, gesture unlock and immediate single-voice buffer playback.
- public/audio/: user-provided clips; no generated replacements or inferred license.
- src/style.css: portrait-first layout, large touch targets, safe-area padding.
- tests/unit/ and tests/browser/: logic and interaction tests.

## Saves

One active trip: out-for-berries:run:v1. Mouse best remains out-for-berries:best:v1; snake best uses out-for-berries:best:snake:v1. Map zoom uses separate out-for-berries:zoom:v1. The retired out-for-berries:sound:v1 preference is ignored; the supplied clips do not change or erase game saves. Existing v1 mouse saves need no migration: absent species means mouse. Snake saves extend v1 with species, stillTurns, prey, new tally fields and optional lastHeard predator memory, plus optional mouse-prey roamTarget (walkable non-exit point/null) and roamRecent (up to 12 walkable non-exit positions); validators use the appropriate mode's maps, IDs, bounds and exact food accounting. Optional validated `facing` (left/right) on player/NPCs preserves last horizontal movement; old saves default left. Legacy mouse/snakes state property names now mean player/predators. Both prey and predator plans derive from saved state; earned pounce charge is persisted. There is no arming mode; eligible food targets derive from current state and retain full-cell hit areas despite smaller creature artwork. Progress is local to this browser/origin, not synced. Each accepted turn saves immediately. Old/corrupt saves show recovery UI; denied/full storage degrades to an in-memory session. New trail opens a separate icon chooser with no selection. Go requires an explicit animal choice and confirmation before replacing an unfinished trip. Choice/cancel does not save or advance time. Continue/retry/intermediate trails keep the current species.

No service worker in this prototype: a reload requests the latest deployment instead of leaving an old offline build installed.

## Offline generator calibration
- `npm run calibrate -- --strict` creates 30 specimens and JSON/Markdown reports under ignored .local/calibration. Defaults: 192 screening + 384 independent audit attempts/map, fixed player mixture, full-clear replay witnesses. This is an intentional simulation workload (minutes), not browser testing.
- `src/calibration/` owns proposals, visible-information players, actual-engine simulation, measured selection and raw/awarded statistics. `createEngine(catalog)` isolates custom maps without mutating the live catalog.
- CALIBRATION.md describes reproduction/fresh-seed checks. `calibration/training.json` retains all maps, samples and witnesses; unit tests regenerate maps and replay certificates. Keep audit data independent from selection/fitting.
- Runtime/progression changes require the full silent local check plus CI; use focused actual-Pages checks after deployment rather than repeating the full live matrix. Pure offline research does not require a runtime release.

## Generated trips / completion stars
- Runtime: game/generated.ts resolves validated versioned seed triples; awards.ts computes exact thresholds/maxima. Legacy saves still use authored catalogs. Generated map roaming is independent of its position in the trip, preserving calibration certificates.
- `fresh-trips.ts` owns on-demand generation/history/cancellation; `direct.worker.ts` calls `game/prepare-trip.ts`, using bounded structural and actual-engine escape checks only. No bot difficulty screening or certified stock in the live path. `trail-pool.ts` / `generation.worker.ts` remain historical code covered by legacy tests, not imported by the app.
- Legacy trip metadata v2 maps to frozen direct-v6; v3 uses frozen woodland-roster-v1; v4 uses frozen woodland-roster-v2; v5 adds Mouse-only squeeze terrain via `squeeze-generator.ts`; v6 adds Rabbit via frozen `rabbit-generator.ts`; v7 thins only Rabbit food via `rabbit-forage.ts` and supplies map-owned prices while preserving other species; v8 uses `wildlife-generator.ts` to replace species slots, with map difficulties N/N+1/N+2; v1 still resolves the original generator. Selection is per species through highest completed+1 (cap98), derived from persistent earned stars; any medal qualifies. A recovered won save repairs missing award writes. Blocked storage retains this session's completions.
- New best-score keys use `out-for-berries:best:<species>:d<N>:v3`, isolating old scores. Existing `:d<N>:v1:star` awards carry forward; authored stars count as level-one completion. The save envelope/key remains v1. Each v2 map is weighted by its own difficulty only at final settlement, with unmultiplied death deductions and one rounding.
- `campaign.test.ts` covers ascending live-state escape replay, growth boundaries, final-only weighted scoring, star/progression migration, storage denial, highest-level saves and worker history/cancellation. All historical direct-map checksums/witnesses still replay.
- generated-trips.test.ts replays all 30 maximum-score witnesses in actual three-stage trips, validates saves/death/retry/best/star rules, and tests pool errors/history.
- generated-trips.spec.ts covers selector/320px/accessibility, all medals/species, reload/cancel, unused-map handoff, pending-worker errors/cross-tab safety, real three-stage generated input journeys and native worker responsiveness in all engines.
- `snake-ambush.ts` owns deterministic hide plans, player-only discovery and first-hidden-turn-only rustle markers; actor state/validation, actual visibility, UI and wildlife conservation share those rules. `ambush-squeeze.test.ts` and browser counterparts cover timers/reload, eight-neighbor detection, NPC meals/returns, cancellation, concealed-target leaks, four squeeze corners, old-save peeks and real touch/assistive input. Historical v1 award/certificate fixtures explicitly restore old NPC snake cadence/no Ambush; current gameplay/worker validation never enables that replay switch. `squeeze-generator.test.ts` freezes v4 hashes for all five animals and checks v5 connectivity, gap availability, preserved inventory/trees/escape routes, deterministic structural retries and real-engine escapes; `squeeze-generation.spec.ts` covers native-worker maps and real opening moves/reload. New mechanics/terrain do not recalibrate old evidence.
- `rabbit.test.ts` covers four Bound directions/cooldown/terrain/exit rules, path food/audio, visible and unseen captures, v5 hashes, grass-only distributed forage, five ascending level ranges through100, every certificate action’s saved state, largest explored-save size, random actions/retries, independent progression/awards and persistent worker history. Rabbit saves require v6+ plus boolean `boundRest`; ordinary grass is not an inventory. `rabbit.spec.ts` covers native workers, touch/click/Enter/Space/Shift controls, cooldown/facing/reload, fatal-tap retry protection, all six food crops/original hashes, actual three-map touch journey/family and 320px accessibility. Tests remain silent/two workers; no retry-based local acceptance.
- Wildlife v8: per-actor predator planning reserves projected destinations in original execution order; movement cancels rather than retargets. `npcKind()` resolves explicit v8 kinds and historical defaults. Falcon/Squirrel helpers support single-actor dispatch while seeing all blockers; old trip planning stays on its prior path. New prey Rabbit has saved `boundRest`; Fox Snake meals share Owl's delayed same-identity return ledger. Rabbit45 + Snake25 + Lizard20 replaces three Mouse30 slots; ceilings and best namespaces stay unchanged. Collection/tallies/receipts use trusted map prices. Falcon shelter covers climbed player/NPC Squirrels as well as tree-perched Owls. Browser tests cover all new sprite roles/facing, native six-species v8 workers, Rabbit Bound/reload/receipts and Squirrel/Falcon refuge; unit tests replay all six 98/99/100 journeys and preserve v7 maps/budgets.
- Climbed-prey visibility: `climbed-prey.spec.ts` checks v7/v8 actual climb, supplied squirrel art/awareness/gold climb bar, inaccessible tree cells, rejected keyboard/touch capture, redraw/reload, remembered-fog non-reveal, and marker removal/capture after descent. Rendering/accessibility only; no AI/save/generator version changes.
- Rabbit follow-up: `foodPoints(kind,level)` resolves trusted generated-map prices for collection, tally validation, completed receipts and ceilings; global VALUES retain historical defaults. V6 prices/maps never migrate. Best-record validation accepts either v6/v7 inventory ceiling to preserve records across small rounding differences. `rabbit-forage.test.ts` freezes v6 hashes and tests thinning/preserved terrain/actors, prices, old/new receipts/retries and all selectable-level best-record bounds. Browser regressions require correct Fox/Owl sprites for v6/v7, no snake artwork, default clickable walk/Bound arrows, selected Bound gold-fill/two-hop-only arrow counts with no extra strokes, ignored filtered-out taps, charge/toggle/Escape/reload, and touch/Enter/Space/Shift input in both modes. Bound selection is transient UI state, never an accepted turn or persisted charge change.
- Existing control/audio tests use explicitly resumed legacy saves where they need authored coordinates; new-game tests use the actual generated flow. All browser checks remain silent.
