# Generator calibration

Generator: woodland-calibration-v1; selector: measured-band-v1; player: visible-forager-v1
Seed: 20261226; 384 independent audit trials/map; 192 selection trials/map; 3 variants/tier.
Raw percentile tolerance: 10 points against the running lower envelope (no cumulative upward drift).
Curve: {"kind":"exponential","rate":1.75}; all acceptance checks: **PASS**

| Animal | Tier | Raw p5 / p50 / p95 | Raw mean | Awarded mean | Survived | Timeouts | Maximum |
|---|---:|---|---:|---:|---|---:|---:|
| mouse | 1 | -10 / 150 / 160 | 117.90 | 117.90 | 955/1152 | 0 | 160.00 |
| mouse | 2 | -10 / 140 / 160 | 102.39 | 181.18 | 845/1152 | 0 | 280.00 |
| mouse | 3 | -10 / 95 / 160 | 76.34 | 241.50 | 721/1152 | 0 | 490.00 |
| mouse | 4 | -10 / 75 / 160 | 56.81 | 324.54 | 621/1152 | 0 | 857.50 |
| mouse | 5 | -10 / -10 / 145 | 38.80 | 419.93 | 382/1152 | 0 | 1500.63 |
| snake | 1 | -10 / 130 / 160 | 120.69 | 120.69 | 1066/1152 | 0 | 160.00 |
| snake | 2 | -10 / 120 / 160 | 89.03 | 157.78 | 847/1152 | 0 | 280.00 |
| snake | 3 | -10 / 90 / 160 | 72.62 | 228.29 | 823/1152 | 0 | 490.00 |
| snake | 4 | -10 / 40 / 160 | 57.23 | 324.28 | 688/1152 | 0 | 857.50 |
| snake | 5 | -10 / -10 / 160 | 34.06 | 375.62 | 380/1152 | 0 | 1500.63 |

Full-clear witnesses: 30/30.
Candidates: 384; simulated attempts: 38502; elapsed: 462.4 seconds.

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
- {"species":"mouse","difficulty":2,"version":2,"rawHardening":true}
- {"species":"mouse","difficulty":2,"version":3,"rawHardening":true}
- {"species":"mouse","difficulty":3,"version":1,"rawHardening":true}
- {"species":"mouse","difficulty":3,"version":2,"rawHardening":true}
- {"species":"mouse","difficulty":3,"version":3,"rawHardening":true}
- {"species":"mouse","difficulty":4,"version":1,"rawHardening":true}
- {"species":"mouse","difficulty":4,"version":2,"rawHardening":true}
- {"species":"mouse","difficulty":4,"version":3,"rawHardening":true}
- {"species":"mouse","difficulty":5,"version":1,"rawHardening":true}
- {"species":"mouse","difficulty":5,"version":2,"rawHardening":true}
- {"species":"mouse","difficulty":5,"version":3,"rawHardening":true}
- {"species":"snake","difficulty":2,"version":1,"rawHardening":true}
- {"species":"snake","difficulty":2,"version":2,"rawHardening":true}
- {"species":"snake","difficulty":2,"version":3,"rawHardening":true}
- {"species":"snake","difficulty":3,"version":1,"rawHardening":true}
- {"species":"snake","difficulty":3,"version":2,"rawHardening":true}
- {"species":"snake","difficulty":3,"version":3,"rawHardening":true}
- {"species":"snake","difficulty":4,"version":1,"rawHardening":true}
- {"species":"snake","difficulty":4,"version":2,"rawHardening":true}
- {"species":"snake","difficulty":4,"version":3,"rawHardening":true}
- {"species":"snake","difficulty":5,"version":1,"rawHardening":true}
- {"species":"snake","difficulty":5,"version":2,"rawHardening":true}
- {"species":"snake","difficulty":5,"version":3,"rawHardening":true}

## Failures
No curve-fitting error.

## Maps
### mouse D1 version 1 seed 20890609
Screening target mean: {"low":112.4,"high":139.60000000000002}; audit p5/p50/p95: -10/150/160

```
#######E####
#........Pg#
#........s.#
#....g.i...#
#.......g.g#
#g.g.......#
#g..b.gg...#
#.i...g.g..#
#......gbb.#
#.g.......b#
##b.....gs.#
#g.b.b..g..#
#..g.....bb#
#gg#...g.b.#
#g.##.@....#
############
```

### mouse D1 version 2 seed 20270154
Screening target mean: {"low":112.4,"high":139.60000000000002}; audit p5/p50/p95: -10/155/160

```
#######E####
#g.#gsgbPg.#
#gg.i.g...g#
#..g.......#
#.g...b..#.#
#g#.sg...b.#
#g.g..g...b#
#ggg.gg.ggb#
#.bggg..g.g#
#ggbg......#
#gg.g....gg#
##gg.i...g.#
#bg...g#.g.#
#b....bg...#
#..g.@....g#
############
```

### mouse D1 version 3 seed 20278073
Screening target mean: {"low":112.4,"high":139.60000000000002}; audit p5/p50/p95: -10/135/160

```
###E########
#.#...gg.P.#
#bg....ggb.#
#.g.gg.s.gb#
#i.big.bg.g#
#.....s.g.g#
#...b.#....#
#g#gg.....g#
##g..#.....#
#bgg.b#.g#.#
#.b.#.g#g..#
#.....#....#
##gg..#....#
#gg.g...b..#
#.#..g@g...#
############
```

### mouse D2 version 1 seed 20367973
Screening target mean: {"low":85.472,"high":106.688}; audit p5/p50/p95: -10/150/160

```
###E########
#b.........#
#P..gg.bb..#
#ggg...g...#
#....#....b#
#b.###.bg.##
#.g##g..gg.#
#.gg...gggg#
#g..b.g..gg#
#s.i..g...g#
#.g.i..g.g.#
#.#g.b..#.##
#.b.#.####g#
#.....s.#..#
#@g..b#.ggg#
############
```

### mouse D2 version 2 seed 21213724
Screening target mean: {"low":85.472,"high":106.688}; audit p5/p50/p95: -10/135/160

```
########E###
#.gg#....gg#
#....#g...g#
###i.#.P..g#
#.g......gg#
#.#.ss....##
#g...g...###
#......ggg.#
#...#gbg#g.#
#gg....g.bb#
#.bb...ggb.#
#...g..bgb##
#i.g....gg.#
#..b.g.g.#b#
#.@..g.g...#
############
```

### mouse D2 version 3 seed 20279082
Screening target mean: {"low":85.472,"high":106.688}; audit p5/p50/p95: -10/90/160

```
#####E######
#..........#
#.....g..bg#
#g...P....b#
#b.....#..g#
##sg...bg..#
#s...b..b..#
#.g.i.....##
#.gg.bb..#b#
#g.....ggg.#
#gggg#...#.#
#.g.b...#..#
#.i......gg#
#g...g.g...#
#...@#..gg##
############
```

### mouse D3 version 1 seed 20264253
Screening target mean: {"low":64.46816000000001,"high":81.01664000000001}; audit p5/p50/p95: -10/95/135

```
#####E######
#gP....bb.g#
#....b#..gg#
##.bg....g.#
##..gbg...g#
#.s.....ggg#
#gb..g#.#.##
#g......g..#
#i.......#g#
#..#......g#
#.#ggg.ggg.#
#..bsb..#g.#
#.........g#
#....b##...#
#.@..#ig.b.#
############
```

### mouse D3 version 2 seed 21110004
Screening target mean: {"low":64.46816000000001,"high":81.01664000000001}; audit p5/p50/p95: -10/125/160

```
########E###
#.g#gb.g...#
#P.g#......#
#b#.i.#.b#.#
#g.#ggg....#
#g#.b.s..g.#
#...#....bg#
#..g....b.g#
#.#..g..b#.#
#.s....g.g##
#.#g....b.g#
#.i..g.....#
#........gb#
#...g..g.b##
###...g@...#
############
```

### mouse D3 version 3 seed 25830728
Screening target mean: {"low":64.46816000000001,"high":81.01664000000001}; audit p5/p50/p95: -10/85/160

```
#####E######
##.g.......#
#.g.g...#..#
#.b#bb.#...#
#g#..bP...g#
#.g...b..s##
#...b#.g..g#
#..gg......#
#bb##b.ggg.#
#.b.i..##..#
#.#.i.s...g#
#g#..g.g...#
#..#.......#
#..##g.gg..#
#.###.ggg#@#
############
```

### mouse D4 version 1 seed 25711170
Screening target mean: {"low":48.08516480000001,"high":60.99297920000001}; audit p5/p50/p95: -10/80/130

```
####E#######
#g...P..b###
##..b..b.b##
#.....##ggg#
#..g.gg..g.#
#..#P#bii..#
#..gg.g.gg.#
#.....b#.gg#
##....s#g.g#
#....g##...#
#.....gbg###
#.g.....gg.#
#.b......sb#
#g..g.#.#..#
#...g@g..#b#
############
```

### mouse D4 version 2 seed 21215742
Screening target mean: {"low":48.08516480000001,"high":60.99297920000001}; audit p5/p50/p95: -10/-10/150

```
#####E######
#...P.g.g#g#
#.bggbg###g#
#i.....bggg#
#.....g.#..#
##g....g#.P#
#b#...b...g#
#...gg.....#
#....#i...g#
##.ggg...gg#
#b.g#b.#...#
#ggg..s..b.#
#.gb..g....#
#g.........#
#.....bsg.@#
############
```

### mouse D4 version 3 seed 22689867
Screening target mean: {"low":48.08516480000001,"high":60.99297920000001}; audit p5/p50/p95: -10/65/160

```
########E###
#g.....b.gg#
#....bbb..g#
#.g....g.#.#
#g..b#...#g#
#...Pb.ggP.#
#.....g.bs.#
#..g#i.gggb#
#......ggg.#
#b.#.#.#g#.#
#.g#gb...s.#
#...g.g...g#
#...#.g.gg.#
#.#..###..##
#@...#i.g###
############
```

### mouse D5 version 1 seed 22884496
Screening target mean: {"low":35.306428544000006,"high":45.37452377600001}; audit p5/p50/p95: -10/-10/140

```
###E########
##...P.g.P.#
###g...#.#.#
#...g...bgb#
#.#.g.....##
##gig....gg#
#.....#....#
#gg.#..b.#.#
#.#.gibs..b#
#g.#s.g.g..#
#..bg#....g#
#.....b...g#
##..#...b.g#
#...#.gb.gb#
###gg.#..@.#
############
```

### mouse D5 version 2 seed 22578228
Screening target mean: {"low":35.306428544000006,"high":45.37452377600001}; audit p5/p50/p95: -10/-10/150

```
######E#####
#g.PP.bbg.g#
#.#g.....#.#
#......g...#
##g...ggg.g#
#......g..i#
#..b..b#.gg#
##....sggg.#
#.##.#...#g#
#..#..b.b..#
#g...#...gg#
#s..#.....b#
#..gb..g..g#
##..##bg..i#
#..g..g.@.b#
############
```

### mouse D5 version 3 seed 21957773
Screening target mean: {"low":35.306428544000006,"high":45.37452377600001}; audit p5/p50/p95: -10/-10/145

```
########E###
#.#......gP#
#..b..g.i#.#
#b..g....bs#
#...g...P..#
#...#......#
#gsg.g..b.g#
#....##g...#
#.g#.ggg..b#
#gbgb....b.#
#b.#....g.g#
#g#i....ggg#
#......b#..#
#.g.....#g.#
##g..@..##g#
############
```

### snake D1 version 1 seed 21262238
Screening target mean: {"low":112.4,"high":139.60000000000002}; audit p5/p50/p95: -10/130/160

```
#####E########
#g.gg........#
#....g...ggg.#
#g..g...P.gg.#
#......#.#...#
#gg.g...gg...#
#g..gg.ggg..##
#gg..g..#gg..#
#..g...ogg...#
#ggg...#g.g.g#
#ggg..og.....#
#g.#g......g.#
#......g.g.g.#
#..l....m..gg#
#.#..gg.o.og.#
#.mg..gg..gg.#
#.ggg.ggo..gg#
#.gg#.gl.....#
#..ogggg.@g#g#
##############
```

### snake D1 version 2 seed 21374886
Screening target mean: {"low":112.4,"high":139.60000000000002}; audit p5/p50/p95: -10/130/160

```
#########E####
#.g...o...#gg#
#.......#o...#
#...og...g..g#
#...goP...g..#
#...g....g.o.#
#......gg.g.g#
#.......gg...#
#.....#.g...g#
#.g....gg....#
#gg..g..g..gg#
#...#go.g.g.m#
#gg.g#g#g#gg.#
#.g.g#.g...l.#
#.g....l.#.g.#
#..g...g.g..g#
#...m.g...g..#
#g....#gg....#
#g.@gggg.g#g##
##############
```

### snake D1 version 3 seed 21487534
Screening target mean: {"low":112.4,"high":139.60000000000002}; audit p5/p50/p95: -10/130/160

```
###E##########
#g#.....gg.g.#
#.P.l..#....g#
#.#.g......g.#
#g..g....ggg.#
#..g....g..l##
#...o..gg..gg#
#.g.....g.o..#
#..gg#.....g.#
#g..##...oggg#
#g....o...##.#
##...gg#....g#
#....o.gg....#
#...g..ggg...#
#..#..ggmg.g.#
#gg#.g...gg..#
#..ggg#......#
#mg#.ggg.g...#
#g..o.gg..#@.#
##############
```

### snake D2 version 1 seed 21682163
Screening target mean: {"low":85.472,"high":106.688}; audit p5/p50/p95: -10/120/160

```
####E#########
#g.g.#.m.....#
#.......g.g.g#
##.....g....l#
#g....P..ggog#
#....l#.gg#.g#
#.....#gg..gg#
#.gg..g..og.g#
#.g##g...g...#
#.g.....gg..g#
#..ogggg.g...#
#g...#.gg...g#
#...g#mgg....#
#.#g#...#g...#
#.......ggo..#
#....g.gg.g..#
#...g.g#....g#
#....ggg.o.#g#
#@.g....ggg.o#
##############
```

### snake D2 version 2 seed 21794811
Screening target mean: {"low":85.472,"high":106.688}; audit p5/p50/p95: -10/100/160

```
###########E##
#..g#o......g#
#gg.#.m.ggg..#
##......Pgg#.#
#.......g.g.##
#g#g.....g#.g#
#........g...#
#.....glo.o..#
#....o.o.gg..#
#gg#.......g##
#.#......g...#
#g#g.....g#..#
#.g.....gg...#
#g#....gg.mg.#
#....g...g.g.#
#gg#...g.....#
#g.o....g#...#
#ggg..g.....##
#.l...@g.....#
##############
```

### snake D2 version 3 seed 21279085
Screening target mean: {"low":85.472,"high":106.688}; audit p5/p50/p95: -10/120/160

```
##########E###
#.#.g.g#.go..#
#.Pg##..g.gl.#
##...og.gg...#
#.#gg#g......#
#g.g...g.g..g#
#.g..g...g...#
#..gg.gg.o...#
#.golgg.o....#
#.#.g.ggg.g.g#
#.ggg.gg.....#
#.g.##.g...g##
#.g.........g#
#....g..#...##
###mggg...g.o#
#gg....g.....#
#.......gggg.#
#.#g.....#...#
#g.gm#ggg.@..#
##############
```

### snake D3 version 1 seed 22206817
Screening target mean: {"low":64.46816000000001,"high":81.01664000000001}; audit p5/p50/p95: -10/70/130

```
########E#####
#.o....P.g...#
#......g.#.g.#
#g#..l.#.g.g.#
#.g.....g.#gg#
#g....g.gggg.#
##....#....g.#
#.#.g........#
#.g..g.....o.#
#.#.g..g.g...#
#..o..g.g..#.#
#.........g###
#....g.##.og##
#....gl.#g..##
#.o..g..gm#g.#
#.o..g.g.g...#
#....#....gg.#
#......#.....#
#gm..@...g.g.#
##############
```

### snake D3 version 2 seed 22214736
Screening target mean: {"low":64.46816000000001,"high":81.01664000000001}; audit p5/p50/p95: -10/100/160

```
#########E####
#g.g..g.g....#
#.#.#g#...g..#
#o..gm...gg.g#
#...gg...g.#.#
#..g#gog..ggg#
#...P....g.#.#
##g....mg....#
#...o..o..#g.#
#gg...#....gg#
#..g.#......g#
#..##.....##o#
#gg.gg.g...g.#
#g...gg.l....#
#..#g.g..#...#
#gg#.g##.....#
##.g.og....#g#
#.g#....g...##
##.lg.ggg@..##
##############
```

### snake D3 version 3 seed 21384823
Screening target mean: {"low":64.46816000000001,"high":81.01664000000001}; audit p5/p50/p95: -10/80/160

```
########E#####
#g.g.........#
#m#.#.g.oPg..#
#..g#gg.g.gg.#
#og.gg.g.og..#
#.gg.g#......#
#.g..g#l....m#
#....ggg....g#
#..g..g......#
#..g....gg.g.#
#..#.g..##g..#
#...g.g....#g#
#.g.....##ggg#
#gg...g..#g..#
#.....g#..gg.#
#.g....gg.#.##
##.....g#og.g#
#gg...#g..gg.#
#ogg@..gl...o#
##############
```

### snake D4 version 1 seed 26292257
Screening target mean: {"low":48.08516480000001,"high":60.99297920000001}; audit p5/p50/p95: -10/40/130

```
############E#
#g...........#
#g.#.gggg.#..#
##...lg...g.g#
#....#.#..g#.#
##..g.#......#
#.g..P...P...#
#.gg...g..gmo#
#g.g.....#...#
#o..g..#...g##
##g.......#..#
##.....g...gg#
#..g.......gg#
#og.#..mg#g..#
#...#..l.g..g#
#.g..o...#.#g#
#......g....g#
##.go..#gg.og#
#g.@..#....g##
##############
```

### snake D4 version 2 seed 23996138
Screening target mean: {"low":48.08516480000001,"high":60.99297920000001}; audit p5/p50/p95: -10/-10/160

```
##########E###
#.......o..g.#
#..P###o.#...#
#m...g.og.g..#
#m....g..l..##
#..o#.o.g..#g#
#...gg.g#g##.#
#...g.P.#.gg.#
#..g.g##.....#
#..#g.....g.##
#...........g#
#g.....gg...##
#......ggg..##
#...g......#g#
#l#..gg.....g#
#..g.g.#...#.#
#.g.#g.....g.#
#.g..#o#g....#
#g.#ggg.#.@..#
##############
```

### snake D4 version 3 seed 22537851
Screening target mean: {"low":48.08516480000001,"high":60.99297920000001}; audit p5/p50/p95: -10/90/130

```
######E#######
#g...o.......#
##.g.og#.....#
#g.g#.g...#P.#
#........g#g.#
#g...P...g..g#
#...g.....#..#
#.g.#.....g..#
#.#.go.#..g..#
#...#.....g.g#
#...#...g.og.#
#.....lg.g.g.#
#.......g..g.#
#....m.#..g.g#
###g....#..###
#.o.o...m.g#.#
#.l........g.#
#gg...g......#
#..@..#..ggg.#
##############
```

### snake D5 version 1 seed 21999377
Screening target mean: {"low":35.306428544000006,"high":45.37452377600001}; audit p5/p50/p95: -10/-10/140

```
####E#########
#.m..........#
#o#gg.o..#g..#
#....##..g...#
#.#.#o##..Pgg#
##..#..g...g##
#...og...P...#
#..........g.#
#g....g#gm...#
#.g....##g.g##
#.g#.........#
#.g#o#....g.##
#g...........#
#.g#l.g.g....#
#g.#...go....#
#..g#gg......#
##.#.g.gl.g..#
#####gg.g....#
####gg.g.#g@g#
##############
```

### snake D5 version 2 seed 21588380
Screening target mean: {"low":35.306428544000006,"high":45.37452377600001}; audit p5/p50/p95: -10/-10/160

```
##E###########
#g..o........#
###.#......#.#
##P.g..l.P...#
#.#l.ggg.gm..#
#..g.##gg..o.#
#.g..#..ggg..#
#.g#..gg.gg..#
#og......g...#
#..gg.g.#....#
##g#go##g..g.#
#g...ggg#....#
#ggm..#gg..o##
#.#.#...g....#
#.g........g.#
##.og..g..#..#
#.#g..#.#....#
#...g........#
#..g.......#@#
##############
```

### snake D5 version 3 seed 21596299
Screening target mean: {"low":35.306428544000006,"high":45.37452377600001}; audit p5/p50/p95: -10/-10/130

```
#########E####
##...g#go..g.#
###.o.#.....##
###....#m#...#
##P##g.P.....#
#g.g.#o.....o#
#..#..#.g#...#
#g#g.g...g..o#
#..gg........#
#g#g...g...#g#
#...g...#....#
#.l..#gg...#.#
#g....g##...##
#..g.#.#g.ggg#
#...g......g.#
#..#go#..l#.g#
#.m#.gggg..g.#
##....g......#
#g..#g..g.g@.#
##############
```

