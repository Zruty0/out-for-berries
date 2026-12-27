# Out for Berries

**LOCAL-ONLY SPRITE PREVIEW** — branch `preview/mouse-sprite`, worktree `D:/src/out-for-berries-mouse-preview`. Do not push or deploy this preview without explicit approval. Pete requested localhost comparison only; this overrides the normal automatic-publication rule below. Dev port 5175, test preview 4175; original game 5174 and Space Teamster 5173 stay untouched.

Phone-first, turn-based woodland game. On 2026-12-26 Pete authorized his supplied Crunch Sound.wav for food pickups and Footstep Sound.wav for successful moves after removing all earlier sounds. Keep footsteps quiet; crunch replaces the footstep on food pickups. Prioritize low-latency mobile playback of predecoded clips, with no queued late sounds or snake/win/loss effects; do not restore synthesized effects. Original implementation/visuals inspired by Animal Quest; sound assets are user-provided.

- Run browser tests silently: keep the test-only master output mute in fixtures, Chromium --mute-audio and Firefox media.volume_scale=0. Do not mute real gameplay or host system volume.
- Two modes: mouse on 12×16 trails; snake on 14×20 trails with mice/eggs/lizards, raccoons, and a two-stationary-turn pounce. Both retain food-to-babies endings. Charged pounces are direct gold food/prey targets (never empty landings); the Pounce button is a non-interactive charge indicator, not an arming control.
- Every fresh walk follows New trail → explicit Mouse/Snake icon choice → Go (no preselected animal). Resume, retry and intermediate trail transitions retain the current animal. Replacing an unfinished trip requires confirmation; choosing/canceling must not overwrite its save.
- Idle mice keep 4–8-step reachable roaming destinations and 12 recent positions; prefer fresher ground. Replan on arrival/blockage; seeing the snake interrupts roaming to flee. Keep old saves compatible and previews deterministic.
- Beetles are unaware wanderers: never detect/flee the player, no !/? or movement arrows (including assistive intent text). Keep their alternate-turn cadence and collision stops.
- All other visible prey/predators advertise planned moves, even while wandering; faint blue/red arrows. Prey cancel (never retarget mid-turn) if the player's new landing or a stopped leader blocks their step. No animal pause glyphs: stationary means no arrow; retain !/?. Prey artwork is smaller in snake mode, not its cells/touch targets.
- Prey never enter the player's occupied square, even when hidden; catch by stepping/pouncing onto existing prey, not passive waiting pickups. Raccoons sniff on every fourth turn: detect adjacent hidden players (diagonals included, rock-occluded), update awareness/memory without moving that turn.
- Local sprite registry: `src/sprites.ts`; supplied mouse/snake WebPs stay unchanged. `src/sprite-pixels.ts` removes exterior snake white matte with edge-color recovery and disconnected extraction dust; preserve enclosed highlights/soft alpha. Cached progressive half-size canvases supply DPI-aware, high-quality sprite draws without per-frame image processing. Both images face left natively and mirror for rightward movement. Optional validated `facing` fields track actual horizontal moves/pounces, not plans; vertical/idle/blocked actions retain facing. Retain old-save compatibility, hidden opacity, full-sized targets and predator warnings. Future sprites belong in this same local preview until approved.
- Engine in src/game is deterministic and DOM-free. All state transitions go through act().
- Keep sequential levels with freely usable exit tiles. Nest appears ONLY after the final exit.
- Completion is forgiving; optional foraging is the scoring challenge.
- Retry resets current-level points/items/enemies, never completed-level points.
- Validate persisted state before use. Save after every accepted action.
- Keep phone targets large; test Chromium touch, WebKit phone, and Firefox desktop.
- Run npm run check before shipping. GitHub Actions deploys main to Pages.
- Commit scoped changes. Pete gave standing approval on 2026-12-26 to automatically push and deploy tested Out for Berries updates. Do not ask for publication approval again; verify GitHub CI, Pages deployment and the live game. This approval applies only to this project.
