# Direct-generator independent validation

Frozen distribution: `direct-woodland-experiment-v6`, source `9c28c4d`. Master seed **90261227**, disjoint from tuning seed 20261227. Output-identical selection/caching optimizations were subsequently checked against all 360 map checksums; no difficulty tuning or map reselection used these results.

Both animals × 15 difficulties × 12 maps × 48 ordinary foraging attempts = **360 maps / 17,280 attempts**. Three equal fixed forager profiles, unchanged animal mechanics. Difficulties 13–15 extend beyond the exploratory tuning range of 1–12.

Predeclared diagnostic: mean delivered food / available food, counting death as zero; target `0.70 × 0.95^(difficulty−1) ± 0.20`, lower floor 0.10, upper ceiling 0.95. A timeout fails acceptance. This is NOT awarded score, and these broad normalized bands are NOT comparable to the shipped selector’s narrow raw-score bands.

**265/360 (73.6%) maps within band.** The provisional ~90% reliability goal was not met. There are 12 independent maps per animal/level, not 576 independent maps. Results describe these bots, not human difficulty.

**360/360** constructed escape witnesses replay successfully. The separate partial-observation exit policy survived **1079/1080** attempts. No standalone foraging timeouts. These are escape proofs, not full-food certificates.

## mouse

| Difficulty | Size | Predators | Food value | Mean delivered | Forager survival | Maps in band |
|---:|:---:|---:|---:|---:|---:|---:|
| 1 | 12x16 | 1 | 160 | 73.3% | 80.7% | 7/12 |
| 2 | 12x16 | 1 | 160 | 63.2% | 72.2% | 8/12 |
| 3 | 12x16 | 1 | 160 | 63.2% | 73.3% | 6/12 |
| 4 | 12x16 | 2 | 160 | 73.4% | 87.2% | 7/12 |
| 5 | 12x16 | 2 | 160 | 58.3% | 69.1% | 7/12 |
| 6 | 14x18 | 2 | 215 | 46.5% | 52.8% | 6/12 |
| 7 | 14x18 | 3 | 215 | 50.8% | 62.8% | 10/12 |
| 8 | 14x18 | 3 | 215 | 48.0% | 60.1% | 6/12 |
| 9 | 14x18 | 3 | 215 | 39.7% | 49.7% | 5/12 |
| 10 | 14x18 | 4 | 215 | 43.5% | 58.7% | 11/12 |
| 11 | 16x20 | 4 | 260 | 33.3% | 47.6% | 8/12 |
| 12 | 16x20 | 4 | 260 | 18.3% | 26.6% | 5/12 |
| 13 | 16x20 | 5 | 260 | 28.9% | 41.7% | 11/12 |
| 14 | 16x20 | 5 | 260 | 31.6% | 42.9% | 10/12 |
| 15 | 16x20 | 5 | 260 | 27.1% | 38.0% | 8/12 |

Within: **115/180**. Below band: 41; above: 24.

## snake

| Difficulty | Size | Predators | Food value | Mean delivered | Forager survival | Maps in band |
|---:|:---:|---:|---:|---:|---:|---:|
| 1 | 14x20 | 1 | 160 | 69.3% | 88.0% | 10/12 |
| 2 | 14x20 | 1 | 160 | 63.1% | 80.4% | 10/12 |
| 3 | 14x20 | 1 | 160 | 59.2% | 73.8% | 7/12 |
| 4 | 14x20 | 2 | 160 | 54.2% | 79.0% | 10/12 |
| 5 | 14x20 | 2 | 160 | 49.2% | 68.2% | 10/12 |
| 6 | 16x22 | 2 | 200 | 56.5% | 73.3% | 9/12 |
| 7 | 16x22 | 3 | 200 | 46.1% | 68.6% | 11/12 |
| 8 | 16x22 | 3 | 200 | 36.5% | 56.9% | 7/12 |
| 9 | 16x22 | 3 | 200 | 37.1% | 50.7% | 8/12 |
| 10 | 16x22 | 4 | 200 | 43.2% | 68.1% | 12/12 |
| 11 | 18x24 | 4 | 240 | 33.5% | 47.7% | 10/12 |
| 12 | 18x24 | 4 | 240 | 36.7% | 55.4% | 11/12 |
| 13 | 18x24 | 5 | 240 | 34.8% | 57.6% | 12/12 |
| 14 | 18x24 | 5 | 240 | 32.2% | 51.7% | 11/12 |
| 15 | 18x24 | 5 | 240 | 24.0% | 40.6% | 12/12 |

Within: **150/180**. Below band: 23; above: 7.

## Sequential trips

6,912 no-retry trip attempts across 144 catalogs; starts 1, 2, 4, 5, 9, 10 each use difficulties N/N+1/N+2. A death ends this measurement; it does NOT model eventual completion after retries or imply the live game loses completed-stage receipts. Final delivery is zero unless all three exits are reached. No trip timeouts.

**144/144 complete-trip escape witnesses replayed.** These use the actual engine’s stage transitions, not just three independent wins.

| Animal | Difficulties | Attempts | No-retry homecomings | Mean delivered across all attempts |
|:---|:---|---:|---:|---:|
| mouse | 1→2→3 | 576 | 337 (58.5%) | 53.1% |
| mouse | 2→3→4 | 576 | 259 (45.0%) | 39.7% |
| mouse | 4→5→6 | 576 | 152 (26.4%) | 20.5% |
| mouse | 5→6→7 | 576 | 108 (18.8%) | 15.5% |
| mouse | 9→10→11 | 576 | 65 (11.3%) | 7.7% |
| mouse | 10→11→12 | 576 | 73 (12.7%) | 8.8% |
| snake | 1→2→3 | 576 | 300 (52.1%) | 39.5% |
| snake | 2→3→4 | 576 | 338 (58.7%) | 42.2% |
| snake | 4→5→6 | 576 | 177 (30.7%) | 22.2% |
| snake | 5→6→7 | 576 | 205 (35.6%) | 25.2% |
| snake | 9→10→11 | 576 | 111 (19.3%) | 12.0% |
| snake | 10→11→12 | 576 | 80 (13.9%) | 7.4% |

## Construction and bounded escape-check timings

A separate 244-map structural test (seed 60261227) covers levels 1,3,5,6,10,11,15,16,20,21,30,50,100 in both modes. **244/244 generated and replayed successfully**, with no structural retries. Node 24 on this desktop, not real phone hardware. Timings include both generation and one escape-route replay; never difficulty simulations. Sample quantiles, not hardware guarantees.

| Difficulty range / sample | Maps | Median | 95th percentile | Maximum |
|:---|---:|---:|---:|---:|
| Sampled levels 1–15 | 140 | 3.8 ms | 8.9 ms | 14.6 ms |
| Level 30 | 20 | 20.8 ms | 30.2 ms | 31.3 ms |
| Level 50 | 20 | 73.8 ms | 84.1 ms | 119.5 ms |
| Level 100 (very small sample) | 4 | 374.2 ms | 577.2 ms | 577.2 ms |

## Interpretation

- Level identities and cheap viability are working; every seed retains the level’s density/population profile.
- Difficulty is not reliably calibrated yet, especially Mouse. Both overly easy and overly hard seeds remain, and adjacent mean outcomes are not strictly ordered.
- Next work should control local encounter geometry (cover, guarded food, escape loops and patrol intersections), rather than merely retuning aggregate terrain percentages. Use new holdout seeds after any distribution changes.
- A sheltered edge route makes empty-handed escape intentionally easy. This is a design tradeoff; runtime integration and human playtesting are still pending.
- No all-food feasibility guarantee, actual-phone latency result, new save format, escalating-trip settlement rule, or live rollout is claimed.

Raw evidence: [Mouse](holdout-mouse.json), [Snake](holdout-snake.json), [structural/timing stress](stress.json). [Topology gallery](gallery.svg).
