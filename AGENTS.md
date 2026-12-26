# Out for Berries

Phone-first, silent, turn-based woodland game. Original implementation inspired by Animal Quest, with no reused assets or code.

- Engine in src/game is deterministic and DOM-free. All state transitions go through act().
- Keep sequential levels with freely usable exit tiles. Nest appears ONLY after the final exit.
- Completion is forgiving; optional foraging is the scoring challenge.
- Retry resets current-level points/items/enemies, never completed-level points.
- Validate persisted state before use. Save after every accepted action.
- Keep phone targets large; test Chromium touch, WebKit phone, and Firefox desktop.
- Run npm run check before shipping. GitHub Actions deploys main to Pages.
- Commit scoped changes. Push/deploy only when requested (initial project push/deployment authorized).
