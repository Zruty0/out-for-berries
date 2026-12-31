# Named games and presentation

Updated: 2026-12-30

## Selection and endings

New game → picture-only animal chart → animal's level screen. No preselected animal. Unlocked animals and their immediate locked children retain supplied art; other locked animals are black silhouettes. Locked buttons remain accessible/inspectable: show only the animal name and highlight only connections to unlocked parents. Strongest-six earned medal halos remain unchanged. Back is outlined and returns to the preceding screen.

Selecting a level prepares three **Adjective Noun** names on that same screen. **Start** plays exactly those maps; no third screen or replacement confirmation. Browsing/Back never replaces a saved game. Start replaces an unfinished game immediately, but only after a valid candidate and durable, concurrency-safe commit. Menu/end/restart actions use New game. Individual stages are maps.

A victory starts with **Dinner is served**, without level numbers, homecoming copy, credits or thanks. Keep family art, medal, score, food tally and actual unlock rewards. **Mouse best score** (or the current animal) uses the species-wide best. A small silent CSS puff celebrates a strictly new record, not ties; reduced-motion disables animation. No changes to gameplay sounds, gain or WAVs.

## Stable names and seeds

`src/game/map-names.ts` uses an isolated presentation RNG. Adjective bands follow map difficulty; noun weights follow actual terrain composition; nouns differ across the three maps. Species, selected level and the global ended-game epoch determine the initial preparation seed. Historical map IDs, inventories, geometry, trip versions and RNG streams remain untouched.

`src/game/game-preview.ts` stores the first accepted candidate in current-epoch `game-previews:v1`. Reload, level switching and Back reuse its seeds and names. Generation stays bounded by the existing worker/certificate budget. An explicit retry after preparation failure advances a separate persisted candidate attempt, not the ended-game counter; successful previews cannot be rerolled. Competing accepted results reuse the first pinned candidate. No universal preparation, Gold or full-clear guarantee is implied.

## One global ended-game counter

`src/game/game-session.ts`, current-epoch `game-session:v1`, stores the counter plus active identity, pinned names, settlement flag and pre-game best. This release does **not** wipe existing v2 achievements/saves. Existing games are adopted with names and an epoch-zero baseline; historical replay/abandon counts are not invented. Already-terminal old games are treated as settled.

Every newly ended game increments once, including successful replays and non-victory endings. Replacing an unfinished game increments once for abandonment **on Start**, not on opening the chooser. A caught game remains retryable/unfinished until replacement. Retry, browsing, failed preparation, preview cancellation and repeated ending recovery never increment. The counter is not an achievement or unlock entitlement; abandonment/non-victory grant neither.

Replacement previews anticipate the old game's abandonment epoch, so Start never changes names already displayed. An active game's names stay fixed through all three maps, retry and reload.

## Persistence and conflicts

Save accepted gameplay first, then settle terminal metadata and victory rewards. A failed run write must remain visible and cannot settle the unsaved ending. Start journals previous/next metadata, persists the new run, then completes the journal. Reload commits the journal only if its exact untouched initial run was saved; otherwise restores previous metadata. Repeated recovery is idempotent.

Preview pinning, starts, settlement and unlock claims share Web Lock `out-for-berries:progress-v2`. Task-boundary yields synchronize cross-tab storage observations, including Firefox. Compare saved-run and session snapshots before committing; stale previews must be selected again. Missing Web Locks or failed persistent writes fail visibly instead of silently overwriting. Browser-wide blocked storage retains warned in-memory-only play.

Tests: `tests/unit/map-names.test.ts`, `tests/browser/presentation.spec.ts`, existing unlock/storage/campaign/native-start/resilience/restart tests. Dedicated audio suites remain deferred.
