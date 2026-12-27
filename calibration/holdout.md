# Generator calibration

Generator: woodland-calibration-v1; selector: measured-band-v1; player: visible-forager-v1
Seed: 40261226; 384 independent audit trials/map; 192 selection trials/map; 1 variants/tier.
Raw percentile tolerance: 10 points against the running lower envelope (no cumulative upward drift).
Curve: {"kind":"exponential","rate":1.75}; all acceptance checks: **PASS**

| Animal | Tier | Raw p5 / p50 / p95 | Raw mean | Awarded mean | Survived | Timeouts | Maximum |
|---|---:|---|---:|---:|---|---:|---:|
| mouse | 1 | -10 / 150 / 160 | 120.12 | 120.12 | 314/384 | 0 | 160.00 |
| mouse | 2 | -10 / 125 / 160 | 90.17 | 160.37 | 252/384 | 0 | 280.00 |
| mouse | 3 | -10 / 95 / 160 | 79.08 | 249.47 | 248/384 | 0 | 490.00 |
| mouse | 4 | -10 / -10 / 160 | 54.69 | 318.41 | 161/384 | 0 | 857.50 |
| mouse | 5 | -10 / -10 / 160 | 43.85 | 468.47 | 122/384 | 0 | 1500.63 |
| snake | 1 | 90 / 130 / 160 | 119.48 | 119.48 | 381/384 | 0 | 160.00 |
| snake | 2 | -10 / 90 / 130 | 88.44 | 155.23 | 360/384 | 0 | 280.00 |
| snake | 3 | -10 / 90 / 130 | 66.48 | 209.95 | 266/384 | 0 | 490.00 |
| snake | 4 | -10 / -10 / 130 | 53.85 | 310.65 | 190/384 | 0 | 857.50 |
| snake | 5 | -10 / -10 / 130 | 45.44 | 470.50 | 181/384 | 0 | 1500.63 |

Full-clear witnesses: 10/10.
Candidates: 173; simulated attempts: 23341; elapsed: 340.5 seconds.

Measured rejection generator, not a human difficulty guarantee. Audit attempts never affect map acceptance or curve fitting. Timeouts are censored and fail acceptance. Full-clear action witnesses certify the food ceiling. Confidence intervals resample maps then attempts. Three calibration specimens do not validate arbitrary unseen seeds or extreme tiers.

## Aggregate audit checks
- {"species":"mouse","from":1,"to":2,"rawHardening":true,"meanRewardIncreasing":true,"maximumIncreasing":true}
- {"species":"mouse","from":2,"to":3,"rawHardening":true,"meanRewardIncreasing":true,"maximumIncreasing":true}
- {"species":"mouse","from":3,"to":4,"rawHardening":true,"meanRewardIncreasing":true,"maximumIncreasing":true}
- {"species":"mouse","from":4,"to":5,"rawHardening":true,"meanRewardIncreasing":true,"maximumIncreasing":true}
- {"species":"snake","from":1,"to":2,"rawHardening":true,"meanRewardIncreasing":true,"maximumIncreasing":true}
- {"species":"snake","from":2,"to":3,"rawHardening":true,"meanRewardIncreasing":true,"maximumIncreasing":true}
- {"species":"snake","from":3,"to":4,"rawHardening":true,"meanRewardIncreasing":true,"maximumIncreasing":true}
- {"species":"snake","from":4,"to":5,"rawHardening":true,"meanRewardIncreasing":true,"maximumIncreasing":true}

## Individual specimen audit checks
- {"species":"mouse","difficulty":2,"version":1,"rawHardening":true}
- {"species":"mouse","difficulty":3,"version":1,"rawHardening":true}
- {"species":"mouse","difficulty":4,"version":1,"rawHardening":true}
- {"species":"mouse","difficulty":5,"version":1,"rawHardening":true}
- {"species":"snake","difficulty":2,"version":1,"rawHardening":true}
- {"species":"snake","difficulty":3,"version":1,"rawHardening":true}
- {"species":"snake","difficulty":4,"version":1,"rawHardening":true}
- {"species":"snake","difficulty":5,"version":1,"rawHardening":true}

## Failures
No curve-fitting error.

## Maps
### mouse D1 version 1 seed 40262235
Screening target mean: {"low":112.4,"high":139.60000000000002}; audit p5/p50/p95: -10/150/160

```
####E#######
#..b.P.....#
#gbg#.b..#.#
#.i....g...#
#.gbgg.....#
#.ggbg.b.gg#
##.b..g.bs##
#..g......b#
#.....i.gg.#
#...g.b....#
#g.g...#.g.#
#.gg..g.g..#
#.....#....#
#....g.g...#
#..g#sg@...#
############
```

### mouse D2 version 1 seed 41310534
Screening target mean: {"low":85.472,"high":106.688}; audit p5/p50/p95: -10/125/160

```
##E#########
#gP.......g#
#g#.b.bi...#
#..g.gb..g##
#i..g....gg#
#g..##.....#
#..g.g.....#
#g.gg.....g#
#..b#.g.bgb#
#...g..s..g#
#...b....g##
#.......g.b#
#gbg..sg.g.#
##bg....ggg#
##.ggg..@.g#
############
```

### mouse D3 version 1 seed 40683169
Screening target mean: {"low":64.46816000000001,"high":81.01664000000001}; audit p5/p50/p95: -10/95/160

```
##E#########
#g..g..gs.g#
#.....ggigb#
#P#...b...g#
#..#...g.#g#
#.g#..bbb..#
#.g.gg..g.##
#b...#.g...#
##gb#g....g#
#bgg.......#
#g.g.g.gib.#
#gs.g..#.g.#
#b.g.#.....#
#g.........#
#..g@...#.##
############
```

### mouse D4 version 1 seed 42045655
Screening target mean: {"low":48.08516480000001,"high":60.99297920000001}; audit p5/p50/p95: -10/-10/160

```
#####E######
#.bb..g..gg#
#..#gg..g.g#
#.b.Pg.ggP.#
#.big..b..##
#.b##g.g..g#
#....#..g#.#
#..b..#gg.g#
#..gsi.gbgg#
#....g#..#.#
#..bgg....g#
#....#...g.#
##.g..b....#
#..#...sgg.#
#..@.g#.#..#
############
```

### mouse D5 version 1 seed 40580458
Screening target mean: {"low":35.306428544000006,"high":45.37452377600001}; audit p5/p50/p95: -10/-10/160

```
########E###
#...g.P....#
#g..##b..P.#
#.#bg.#g...#
#g..ggg.g..#
#.....gg..##
#g.b.......#
##.#..b...##
#.g.#.#....#
#gb...gg##b#
#.gb.gg....#
#.gigig.b..#
#.s.....s..#
#....g..b#.#
#.#..gb..#@#
############
```

### snake D1 version 1 seed 41366967
Screening target mean: {"low":112.4,"high":139.60000000000002}; audit p5/p50/p95: 90/130/160

```
#E############
#....ggg....l#
#...go....g.P#
#g...#....gg##
#.#g.......gg#
#gg.g.....#..#
#.lg.g..g.ggg#
#.g.o.mo.#...#
#g.......gg..#
#.g.....go#..#
#g.g#..#...gg#
#g.m...g.og..#
#..g...g.g..g#
#..g......g.g#
#g#go.......g#
#g.gg.....g..#
#g.g#......#g#
#g.g#g..#g#.g#
#.ggg.@.g..g.#
##############
```

### snake D2 version 1 seed 51631418
Screening target mean: {"low":85.472,"high":106.688}; audit p5/p50/p95: -10/90/130

```
#######E######
#g.....Pgo.g##
#..g.g.g.g..g#
#..ggg.g.l.g.#
#..g.g.##...g#
#m...#....g..#
#...#..gg.o..#
#...o.gg##...#
#......g....##
#....#.gg.g#.#
#..gggg....g.#
#.....#g....g#
#..#gglg.g..o#
#..gg.gg.g.m.#
#..gg....gg..#
#.##g#..#.o..#
#.....g.g.g.g#
#g.#g..g...g.#
#@.o.......#.#
##############
```

### snake D3 version 1 seed 41787901
Screening target mean: {"low":64.46816000000001,"high":81.01664000000001}; audit p5/p50/p95: -10/90/130

```
#######E######
#gg.g..o..o..#
##.#......g#.#
#.gog.....#g##
#m.o....gg#..#
#.#.P.....g#.#
#.g..g.....g.#
#og.g..g.g...#
##..g........#
#..g.......gg#
#.g.#.#g..m.g#
#gl..........#
##.g...g....g#
#.gg.gg..#...#
#.g...l..g...#
#..#.....#..##
#g#o..#..gg..#
#..g.g.g.....#
#.gg.g##g#@.g#
##############
```

### snake D4 version 1 seed 43569303
Screening target mean: {"low":48.08516480000001,"high":60.99297920000001}; audit p5/p50/p95: -10/-10/130

```
###E##########
#...gg#..#.#.#
#.....o.....g#
#..P..g..g.P##
#.ggg...go..g#
#...#.#.....##
##...gg..g.###
#.g.......g.##
##....#..gom.#
#.g....#.gggg#
#g....g#.gg#.#
#.......g.#.g#
#.#....g.gggo#
#.o..#g.#..g.#
#..g..mg..#gg#
#.l#gg..o.#..#
#....##..#...#
#...gg...l#g.#
#.@..g#g..g.g#
##############
```

### snake D5 version 1 seed 41475732
Screening target mean: {"low":35.306428544000006,"high":45.37452377600001}; audit p5/p50/p95: -10/-10/130

```
###########E##
#.......##...#
#gggg..g..Pgg#
#g.#.gg.om..g#
#.g.g.g...o.g#
##g..g#..gg..#
#g.ggg....#..#
#......lP.g..#
#.gg.....gg..#
#.g#........g#
#g.....gg.#.g#
#...g#.#..og.#
#..g#g.#.g...#
#g...#.o.#.g.#
#.......g....#
#.#og..ggg#g.#
##......o..g.#
#.......m#.###
#@.l...g..####
##############
```

