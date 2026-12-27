# Procedural difficulty calibration

**Next-generator research:** [direct-generation experiment](DIRECT-GENERATOR.md) is offline and unfiltered, with fixed per-level terrain recipes and N/N+1/N+2 catalogs. It has not replaced the shipped pipeline below; its provisional difficulty-reliability goal is not yet met.

The game now offers difficulties 1–5 and three generated trails per trip. The offline tooling and evidence below calibrate those choices; old authored saves still resume unchanged.

Runtime generation uses certified starter stock (training/holdout seeds), consumed without reuse, plus a background worker that screens fresh proposals and verifies a full clear. The worker retains the 12-pilot / 192-selection fixed-policy protocol and checks against the selected tier's screening-only raw percentile ceilings. Independent audit outcomes never select runtime candidates. Independent 384-attempt audits remain offline. A pending batch shows progress and supports cancellation/error recovery without replacing the existing trip. Seeds, not entire map snapshots, are saved with generator version 1.

## Fixed contract
- Two animals × five difficulty tiers × three specimen maps = 30 calibration maps.
- Animal behavior, perception, cadence, fleeing, sniffing and player abilities never scale.
- Proposals vary terrain/cover, predator population, positions and idle patrol territories. Prey retain existing terrain-constrained roaming.
- Each specimen contains exactly 160 raw food points, including moving prey. Same inventory at every tier makes raw scores directly comparable.
- Successful completion: collected food value × multiplier. Death forfeits food and pays fixed −10, never multiplied. Empty-handed survival pays 0.
- Raw p5/p50/p95 must not increase beyond a provisional 10-point tolerance. Compare to the running lower envelope, not merely the previous tier: tolerance cannot accumulate into upward drift.
- Only maximum possible reward must increase. Awarded mean may fall; the player's skill should determine their most profitable difficulty. Use the fixed shallow curve 1.025^(difficulty−1), not a curve fitted to force increasing means. Quantiles use the empirical inverse CDF, preserving the death atom.
- Maximum = food inventory × multiplier, certified by a successful full-clear action replay, not just assumed from connectivity.

## Pipeline
1. Deterministic proposal with connected terrain, valid distinct occupants, distant predator starts and legal patrol points.
2. Twelve cheap pilot attempts screen implausible candidates.
3. 192 selection attempts: same equal careful/balanced/ambitious player mixture at every tier. Players see only revealed terrain, remembered food, visible animals and advertised arrows.
4. Accept a fixed raw-mean band and non-increasing raw percentiles; find a full-clear certificate. Oracle access is allowed ONLY for this feasibility certificate, never difficulty measurements.
5. Freeze the map. Run 384 independent audit attempts, with disjoint player seeds. Do not reselect maps or fit multipliers using these audit results.
6. Apply the fixed score curve. Validate maximum growth and raw percentiles on untouched audits, both pooled and individual matched versions. Report mean rewards descriptively; do not require them to rise.
7. Check new generator seeds with the SAME selection rules and frozen multiplier.

The provisional target raw-mean band is ±10% around
`(160 + 10) × 0.8 × 0.78^(difficulty − 1)`, then subtract 10.
These are performance targets, not hidden behavior changes or per-tier score multipliers.

Timeouts are explicitly censored and cause acceptance failure; never disguise them as death or survival.
Confidence intervals use a two-stage bootstrap (maps, then attempts). Hundreds of attempts on three maps are not hundreds of independent maps.

## Reproduce

Use Node 24 and the installed dependencies:

```sh
npm run calibrate -- --out .local/calibration --strict
```

The 30-map calibration uses master seed 20261226. Current fixed curve:
`multiplier(d) = 1.025^(d − 1)`. Rounded single-map maxima: 160, 164, 168, 172, 177. Rounded three-trail maxima: 480, 492, 504, 517, 530.
Live and intermediate scores stay raw. At final homecoming, collected food × multiplier minus fixed death penalties is rounded once to an integer (not per pickup/trail). Internal multipliers correspond to 100%, 102.5%, 105.06%, 107.69%, 110.38%; these, the formula, award thresholds and possible maxima are intentionally not displayed in the game. Each failed attempt forfeits its food and deducts −10, retained after retry and never multiplied. Final homecoming earns one bronze star for completion, two silver at ≥50% of maximum, three gold at ≥90%, evaluated before display rounding. Highest stars persist; shallow-curve best scores use a separate v2 key, preserving but not comparing obsolete steep-curve records.

Fresh-seed checks must freeze that rate rather than refit:

```sh
npm run calibrate -- --seed 40261226 --variants 1 --rate 1.025 --out .local/calibration-holdout
```

Other controls: `--trials`, `--screen`, `--pilot` (multiples of three), `--tiers`,
`--curve linear|exponential`, `--oracle`, `--max-candidates`, `--tolerance`.
`--unfiltered` bypasses measured selection for proposal/stress diagnostics; it is NOT the calibrated generator.
`--strict` returns a failing exit status if any audit, completeness, timeout or maximum-witness check fails.

## Evidence and scope
- The preserved training/holdout reports used the superseded requirement that mean reward rise, and therefore the old 1.75 curve. Their raw trials, map geometry and full-clear certificates remain valid; their awarded-score tables are historical, not current gameplay scores. Current CLI defaults to 1.025 and treats mean growth only as a diagnostic. No regeneration is needed to change the score curve.
- [Training report and all 30 maps](calibration/training.md).
- [Raw attempts, maps, confidence intervals and full-clear action certificates](calibration/training.json).
- [Fresh-seed holdout report](calibration/holdout.md) and [raw evidence](calibration/holdout.json): 10 additional maps, seed 40261226, same selector/settings and frozen 1.75 curve. Progression/feasibility checks passed and all 10 full-clear certificates replayed; independent per-map audit means stayed within the original selection band for 9/10 maps. No refitting or reselection based on holdout audit results.
- Unit tests regenerate every map and replay every certificate through the actual game engine.
- Initial count/geometry-only proposals were unreliable and required excessive multipliers; retaining only a hand-picked sample would not solve that. The measured selector is part of the generator.
- Selection accepted 40 maps from 557 proposals (7.2%). Across 15,360 independent audit attempts, 31/40 per-map means stayed in their original selection band (22/30 training, 9/10 holdout); four were harder and five easier. Progression checks passed and all 40 attainable maxima were certified. Selection acceptance, independent band accuracy and progression checks are different results. Training used 38,502 total simulations / 462 s; holdout 23,341 / 341 s on this host (includes selection/certification work). These are initial five-tier results, not a claim of a universally calibrated endless curve.
- Screening is substantial work. Shipped play starts from checked stock and refills in a worker during play; if stock runs out, starting a new trip can require waiting. The worker never blocks controls or changes difficulty parameters to force a quick result. Cancellation/hidden tabs stop generation; completed queued maps remain cached.
- Extreme tiers have not been calibrated. Proposal parameters saturate and numeric score multipliers eventually overflow; fail explicitly rather than claim infinite scaling.
- Simulated-player rankings still require human playtesting. Calibration measures independent map attempts; a full three-trail trip is a separate experience, now using the explicit cumulative death/retry rule above.
