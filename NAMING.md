# Named games and presentation

Updated: 2026-12-31

## Selection and endings

The first screen contains the title, subtitle **A game of grocery collection and natural selection**, supplied animal artwork, optional **Current game: Rabbit · Level N** (capitalized animal), and state-aware actions. For an ongoing game, **Continue game →** is first/pink/primary, with **New game →** below in green. For a completed game (including hungry non-victory endings), **New game →** is first/pink/primary, with **View results →** below in green. Without a save, New game is the sole primary action. All title action buttons have the same trailing arrow. No additional introductory prose, map-count/turn-based blurb, title best-score footer or Woodland lives label. Save/recovery warnings remain available; best scores remain on results screens.

New game → picture-only animal chart → animal's level screen. No preselected animal. Unlocked animals and their immediate locked children retain supplied art; other locked animals are black silhouettes. Locked buttons remain accessible/inspectable: show the animal name followed by **is locked** for reachable locked animals; silhouettes still show only the name. Highlight only connections to unlocked parents. Strongest-six earned medal halos remain unchanged. Back is outlined and returns to the preceding screen.

Selecting a level prepares three **Adjective Noun** names on that same screen. **Start** plays exactly those maps; no third screen or replacement confirmation. Browsing/Back never replaces a saved game. Start replaces an unfinished game immediately, but only after a valid candidate and durable, concurrency-safe commit. Menu/end/restart actions use New game. Individual stages are maps.

The exit compass shows an eight-way arrow instead of direction abbreviations, retaining the engine's existing nearest-exit hint and a full-word accessible direction. Between maps, list all three saved map names: finished maps **Complete**, the next map **Current** (`aria-current="step"`), later maps **Upcoming**. Show **Score so far** using the existing cumulative score calculation, and Next map. No crossed-map eyebrow, forest glyph, satchel/nest prose or progress dots. Names/score and continuation survive reload without changing saved gameplay.

A victory starts with **Dinner is served**, without level numbers, homecoming copy, credits or thanks. Keep family art, medal, score, food tally and actual unlock rewards. **Mouse best score** (or the current animal) uses the species-wide best. A small silent CSS puff celebrates a strictly new record, not ties; reduced-motion disables animation. No changes to gameplay sounds, gain or WAVs.

## Stable names and seeds

`src/game/map-names.ts` uses an isolated presentation RNG. Five 12-word adjective bands follow map difficulty: **1–3, 4–6, 7–10, 11–15, 16+**. Every adjective is eligible somewhere by level 16; no vocabulary tier is reserved for later maps. Random selection does not guarantee every word has appeared in a particular playthrough. The 18 terrain-weighted nouns are eligible from the start. Neither adjectives nor nouns repeat within a new three-map game, including across difficulty-band boundaries. Existing active games retain their saved names, even if assigned before this rule. Species, selected level and the global ended-game epoch determine the initial preparation seed. Historical map IDs, inventories, geometry, trip versions and RNG streams remain untouched.

`src/game/game-preview.ts` stores the first accepted candidate in current-epoch `game-previews:v1`. Reload, level switching and Back reuse its seeds and names. Generation stays bounded by the existing worker/certificate budget. An explicit retry after preparation failure advances a separate persisted candidate attempt, not the ended-game counter; successful previews cannot be rerolled. Competing accepted results reuse the first pinned candidate. No universal preparation, Gold or full-clear guarantee is implied.

## One global ended-game counter

`src/game/game-session.ts`, current-epoch `named-games:v1`, stores the counter plus active identity, pinned names, settlement flag and pre-game best. This release does **not** wipe existing v2 achievements/saves. Existing games are adopted with names and an epoch-zero baseline; historical replay/abandon counts are not invented. Already-terminal old games are treated as settled.

Every newly ended game increments once, including successful replays and non-victory endings. Replacing an unfinished game increments once for abandonment **on Start**, not on opening the chooser. A caught game remains retryable/unfinished until replacement. Retry, browsing, failed preparation, preview cancellation and repeated ending recovery never increment. The counter is not an achievement or unlock entitlement; abandonment/non-victory grant neither.

Replacement previews anticipate the old game's abandonment epoch, so Start never changes names already displayed. An active game's names stay fixed through all three maps, retry and reload.

## Persistence and conflicts

Save accepted gameplay first, then settle terminal metadata and victory rewards. A failed run write must remain visible and cannot settle the unsaved ending. Start journals previous/next metadata, persists the new run, then completes the journal. Reload completes the journal when the save matches its previous or exact untouched new run; an unexpected newer save is preserved and reported as a conflict. Repeated recovery is idempotent.

Preview pinning, starts, settlement and unlock claims share Web Lock `out-for-berries:progress-v2`. Task-boundary yields synchronize cross-tab storage observations, including Firefox. Compare saved-run and session snapshots before committing; stale previews must be selected again. Missing Web Locks or failed persistent writes fail visibly instead of silently overwriting. Browser-wide blocked storage retains warned in-memory-only play.

Tests: `tests/unit/map-names.test.ts`, `tests/browser/presentation.spec.ts`, existing unlock/storage/campaign/native-start/resilience/restart tests. Dedicated audio suites remain deferred.
