# Falcon energy — frozen trip v19

Updated: 2026-12-31

## Rules and compatibility
- Player Falcon only. One unit per accepted world turn: one/two-square flight, capture, accepted interruption, Stop and Wait. Rejected inputs, inspection, help, idle time, reload and transitions cost nothing.
- Food/rest never refill energy. Each map/retry starts full. Resolve movement/capture and a legal exit first; a final-unit exit succeeds. Otherwise zero exhausts before NPC resolution: `caught`, `deathCause: exhaustion`, “Out of energy. Try a shorter route.”
- Retry discards failed-map food, resets momentum/energy and retains earlier receipts and the ordinary death penalty. No energy scoring/medal penalty, hunger/home requirement, reward or ended-game settlement on exhaustion.
- `falcon-energy.ts`: capacity = `max(60, ceil(flyable area * .35), terrain/momentum minimum exit turns + 20)`. Flyable area includes interior rocks/trees. Low threshold = `max(10, ceil(capacity * .2))`.
- Remaining is capacity minus `state.turn`, not a mutable ledger. Positive playing energy, zero only on a successful exit or exhausted attempt; reject over-budget receipts, wrong causes/species and an injected energy ledger. No silent save repair.
- Freeze these constants for v19. Future tuning must add a new version/profile dispatch without changing v19 or merely bumping its applicability constant. Historical v17/v18 Falcon stays energy-free.
- v19 delegates exact v18 maps, IDs, inventories, prices and NPC generation. All other fourteen species keep v18 behavior. No progress namespace/reset, altered names, new art or audio.

## Preparation and presentation
- Actual-engine Falcon certificates run the v19 clock through all three maps. The pure terrain floor does not use certificate outcomes or food scores. Eight preparation attempts remain bounded; no score/full-clear gate or budget inflation.
- Falcon pinned previews carry readiness profile19. Old pins revalidate the exact seeds through the real worker. Failed old pins stay intact until explicit retry advances their attempt under the shared lock. Stale workers cannot restore superseded pins; Start rechecks seeds/attempt/profile before the existing durable replacement journal.
- Energy meter shares compact gauge styling, shows remaining/max, accessible turns and a non-colour `!` low indication. Stop/Preview, dashed arcs, top-right help and fixed74px announcement region remain.
- Current Falcon help adds one concise rule and one refreshed real gameplay screenshot. Legacy Falcon help omits the rule and uses its preserved original screenshot; each dialog still displays exactly one image.

## Fixed measurements and limits
- Development starts: 1,2,5,10,25,50,98; seeds835111/835222/835333. Separate check seeds921431/921542/921653. Each set covers all three positions:21 maps, through difficulty100. No seed selection/replacement.
- `tools/falcon-energy-measure.ts`: legacy v18 route observations avoid changing behavior mid-measurement. Ordinary visible exploration lasts area/4 turns, then attempts exit; efficient cleanup is omniscient greedy; slow cleanup inserts two accepted Stop/Wait actions after captures, bounded by2×area (maximum4000), then attempts exit.
- Revised development candidates: coefficients .30/.35/.45 allow ordinary exits21/21 each, slow exits7/11/15 of21. Selected .35 before checking. Check:20/21 ordinary exits and11/21 slow exits fit; the ordinary failure is a bounded route-policy failure at difficulty25, not exhaustion. No check-driven retuning.
- A fitting slow route does not prove full collection: some leave prey, especially on large maps. “fullClear” in exploratory data means no remaining/pending prey, not a medal certificate; NPC competitors may have taken food. Exploratory meal counters include earlier-map tallies. Preserve failed/unfinished samples and exploratory reports.
- Actual v19 ordinary/efficient/slow trips on the fixed development subset starts1/2/5/25/98 are recorded with replayable actions in `actual.json`. Ordinary:5 wins (2 Gold,3 Silver). Efficient:4 Gold wins and1 exhaustion. Slow:4 exhaustions and1 Bronze win with food left behind. Efficient full collection remains possible; these limited scripted routes do not establish human balance.
- Exploratory `development.json` predates the revised policies; `development-routes.json` retains its provisional capacity column. Use the explicit `.35` candidate budgets for that comparison; `check.json` and `actual.json` use the frozen capacity. Never overwrite the original observations.
- Reproduce from the repository with Node24: `node tools/falcon-energy-measure.mjs [--check|--actual] --out <new-path.json>`; output creation is exclusive.
- Actual v19 engine/save tests independently validate14 three-map escape witnesses (42 maps), both fixed seed sets. These are escape evidence, not human balance, universal survival/full-clear/Gold, difficulty ordering or physical-device performance.
- Local release artifacts: `.local/falcon-energy-2026-12-31/`; tracked measurement data under `calibration/falcon-energy-v19/`. Browser tests use two silent workers, zero retries; dedicated audio suites remain deferred and gameplay audio unchanged.
