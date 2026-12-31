# Animal progression

Updated: 2026-12-31

## Fresh start
Pete requested a complete progress reset, not legacy access preservation. `progress-epoch.ts` removes old `out-for-berries:` keys and moves all runtime progress/history/preferences under `out-for-berries:progress:v2:`. Other site data is untouched. Subsequent loads retain this epoch; old tabs cannot restore old progress into it. Every profile starts with Mouse only. Blocked storage uses warned, tab-only memory.

## Graph and rewards
```
                Mouse
           Rabbit · Squirrel
        Deer · Bobcat · Raccoon
     Moose · Fox · Hedgehog · Owl
  Bear · Wolf · Badger · Snake · Falcon
```
Each node connects to its two adjacent children. Either parent can open a shared child. Fifteen animals, twenty links, four unlock steps to the bottom.

Only victories qualify. Zero-star Wolf homecomings are non-victories, like Hungry Bear endings: no best/medal/completion/access reward. Hungry Wolf with a medal still qualifies. Historical offline replay rules and generated maps remain frozen.

One receipt per animal/selectable level (the complete three-map trip). Replay may improve a medal but never adds another unlock opportunity. Two locked children: choose one; one: automatic grant; none: ordinary ending. Deferred choices survive navigation/reload, reconcile alternate-parent grants, and auto-resolve when enough distinct victories cover remaining children. No currency or star quota.

`unlocks.ts` holds pure graph, eligibility, reconciliation and strongest-six medal rules. Profile `animals:v1` stores validated access and species/level receipts with first-run identity, best medal and chosen child. Per-animal levels extend through highest victory + 1, capped at 98.

## Interface and durability
`animal-chart.ts` uses supplied sprites without visible labels, accessible real buttons and quiet curved paths. Unlocked animals and immediately reachable locked children retain normal art; other locked animals are silhouettes. Inspecting a reachable locked node shows its name followed by “is locked”; other locked nodes show only their name. Highlight only links to unlocked parents. Animal → level screen; outlined Back returns to animals. Level selection previews three names; Start launches that exact game without a replacement confirmation. `NAMING.md` specifies pinned previews, counter accounting and recoverable Start. This follow-up preserves current-epoch progress.

Halos display the strongest six earned per-level medals, Gold > Silver > Bronze. No empty slots; replay upgrades replace the same level's medal. Display never changes exact records or gates access.

Winning runs save before profile settlement; startup repairs interrupted reward writes. Web Locks serialize read/reconcile/claim/write across tabs; unavailable locking fails visibly rather than risking lost persistent grants. Storage events refresh/reconcile access. Profile-write failures retain the saved victory, offer retry and block replacement trips. Run-write warnings remain visible even if reward persistence succeeds. Grants never switch species or start a trip. Access is checked before and after asynchronous preparation; active-run conflict protection remains.

## Verification
`unlocks.test.ts`, `unlocks.spec.ts` and `unlock-scenes.ts` cover the graph, distinct victories, shared parents, replay/medal upgrades, full reset, saved choices, interrupted writes, competing tabs, blocked storage and real sprites/accessibility. Mechanics browser fixtures explicitly grant all animals in the new epoch; progression tests disable that fixture. Dedicated audible suites remain deferred; gameplay sound/assets/volume are unchanged. See `.local/unlocks-2026-12-30/FINAL.md` for exact acceptance/publication evidence.
