# Out for Berries

Phone-first, turn-based woodland game. On 2026-12-26 Pete authorized his supplied Crunch Sound.wav for food pickups and Footstep Sound.wav for successful moves after removing all earlier sounds. Keep footsteps quiet; crunch replaces the footstep on food pickups. Prioritize low-latency mobile playback of predecoded clips, with no queued late sounds or snake/win/loss effects; do not restore synthesized effects. Original implementation/visuals inspired by Animal Quest; sound assets are user-provided.

- Engine in src/game is deterministic and DOM-free. All state transitions go through act().
- Keep sequential levels with freely usable exit tiles. Nest appears ONLY after the final exit.
- Completion is forgiving; optional foraging is the scoring challenge.
- Retry resets current-level points/items/enemies, never completed-level points.
- Validate persisted state before use. Save after every accepted action.
- Keep phone targets large; test Chromium touch, WebKit phone, and Firefox desktop.
- Run npm run check before shipping. GitHub Actions deploys main to Pages.
- Commit scoped changes. Pete gave standing approval on 2026-12-26 to automatically push and deploy tested Out for Berries updates. Do not ask for publication approval again; verify GitHub CI, Pages deployment and the live game. This approval applies only to this project.
