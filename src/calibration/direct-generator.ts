import type { Action, Level, Point, Species, Tile } from '../game/types';
import { key, distance, squareDistance } from '../game/geometry';
import { foodValue, validateMap } from './generator';
import type { GeneratedMap } from './generator';
import { random, shuffle } from './random';

export const DIRECT_VERSION = 'direct-woodland-experiment-v6';
export interface Knobs {
  growth: number;
  predatorBase: number;
  rocks: readonly number[];
  grass: readonly number[];
  guardBase: number;
  mouseGuardBonus: number;
  guardStep: number;
  patrolBase: number;
  patrolStep: number;
  depth: number;
  safeLoops: boolean;
  placementSpread: number;
  foodSpread: boolean;
  shelter: boolean;
}
export const DEFAULT_KNOBS: Knobs = {
  growth: 2, predatorBase: 1,
  rocks: [.12, .16, .22, .10, .16, .24, .12, .17, .22, .10, .20, .23, .11, .16, .21],
  grass: [.50, .42, .30, .60, .48, .30, .58, .42, .32, .65, .40, .35, .62, .47, .35],
  guardBase: .25, mouseGuardBonus: .15, guardStep: .02,
  patrolBase: 2, patrolStep: .1,
  depth: .85, safeLoops: true, placementSpread: .8, foodSpread: true, shelter: true,
};
export interface DirectMap extends GeneratedMap {
  profile: ReturnType<typeof profileFor>;
  rockCount: number;
  grassCount: number;
  escapeRoute: Point[];
}
export function profileFor(species: Species, difficulty: number, k: Knobs = DEFAULT_KNOBS) {
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 100) throw Error('Experimental difficulty must be 1–100');
  if (!Number.isInteger(k.growth) || k.growth < 1 || k.growth > 4 || !Number.isInteger(k.predatorBase) || k.predatorBase < 1 || k.predatorBase > 4
    || !k.rocks.length || k.rocks.length !== k.grass.length || k.rocks.some(v => !Number.isFinite(v) || v < .05 || v > .35)
    || k.grass.some(v => !Number.isFinite(v) || v < .05 || v > .8)
    || [k.guardBase, k.mouseGuardBonus, k.guardStep, k.patrolStep, k.placementSpread, k.depth].some(v => !Number.isFinite(v) || v < 0 || v > 1)
    || !Number.isInteger(k.patrolBase) || k.patrolBase < 1 || k.patrolBase > 6) throw Error('Invalid generator hyperparameters');
  const step = Math.floor((difficulty - 1) / 5), theme = (difficulty - 1) % k.rocks.length;
  const width = (species === 'mouse' ? 12 : 14) + step * k.growth;
  const height = (species === 'mouse' ? 16 : 20) + step * k.growth;
  return { width, height, predators: k.predatorBase + Math.floor((difficulty - 1) / 3),
    rockDensity: k.rocks[theme], grassDensity: k.grass[theme],
    vibe: k.grass[theme] >= .55 ? 'thicket' : k.rocks[theme] >= .20 ? 'rock formations' : 'meadow',
    guarded: Math.min(.8, k.guardBase + (species === 'mouse' ? k.mouseGuardBonus : 0) + (difficulty - 1) * k.guardStep),
    patrolRadius: k.patrolBase + Math.floor((difficulty - 1) * k.patrolStep),
  };
}

/** Pure construction: no bot, score measurement, candidate selection or difficulty rejection. */
export function generateDirect(species: Species, difficulty: number, seed: number, knobs: Knobs = DEFAULT_KNOBS): DirectMap {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error('Seed must be uint32');
  const profile = profileFor(species, difficulty, knobs), { width, height } = profile, rng = random(seed);
  const left = rng() < .5;
  const quietX = () => left ? 1 + Math.floor(rng() * 2) : width - 2 - Math.floor(rng() * 2);
  const start = { x: knobs.shelter ? quietX() : 1 + Math.floor(rng() * (width - 2)), y: height - 2 };
  const exit = { x: knobs.shelter ? quietX() : 1 + Math.floor(rng() * (width - 2)), y: 0 };
  const size = width * height, startIndex = start.y * width + start.x;
  const index = (p: Point) => p.y * width + p.x, point = (i: number): Point => ({ x: i % width, y: Math.floor(i / width) });
  const cells: number[] = [];
  const solid = new Uint8Array(size); solid.fill(1);
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) { const i = y * width + x; cells.push(i); solid[i] = 0; }
  const adjacent = (i: number) => [i - width, i + width, i - 1, i + 1];
  const protectedCells = new Set([startIndex, width + exit.x]);
  const escapeRoute: Point[] = [{ ...start }];
  if (knobs.shelter) {
    let x = start.x;
    for (let y = height - 2; y >= 1; y--) {
      protectedCells.add(y * width + x);
      if (y !== start.y) escapeRoute.push({ x, y });
      const next = y === 1 ? exit.x : quietX();
      while (x !== next) { x += Math.sign(next - x); protectedCells.add(y * width + x); escapeRoute.push({ x, y }); }
    }
  }
  if (knobs.shelter) escapeRoute.push({ ...exit });
  const visited = new Uint32Array(size), queue = new Int32Array(size); let stamp = 0;
  const connected = (expected: number): boolean => {
    stamp++; let head = 0, tail = 1; queue[0] = startIndex; visited[startIndex] = stamp;
    while (head < tail) for (const j of adjacent(queue[head++])) if (!solid[j] && visited[j] !== stamp) { visited[j] = stamp; queue[tail++] = j; }
    return tail === expected;
  };
  // No articulation tiles: incidental one-cell choke points must not dictate the whole difficulty.
  const discovery = new Int32Array(size), low = new Int32Array(size);
  const hasLoops = (): boolean => {
    discovery.fill(0); let clock = 0, cut = false;
    const visit = (i: number, parent: number): void => {
      discovery[i] = low[i] = ++clock; let children = 0;
      for (const j of adjacent(i)) if (!solid[j]) {
        if (!discovery[j]) {
          children++; visit(j, i); low[i] = Math.min(low[i], low[j]);
          if (parent >= 0 && low[j] >= discovery[i]) cut = true;
        } else if (j !== parent) low[i] = Math.min(low[i], discovery[j]);
      }
      if (parent < 0 && children > 1) cut = true;
    };
    visit(startIndex, -1); return !cut;
  };
  // Correlated fields make elliptical formations/patches, with seed-specific shapes and orientation.
  const field = (patchArea: number): Float64Array => {
    const values = new Float64Array(size), count = Math.max(3, Math.round(cells.length / patchArea));
    for (let n = 0; n < count; n++) {
      const cx = 1 + rng() * (width - 2), cy = 1 + rng() * (height - 2);
      const sx = 1.1 + rng() * 2.5, sy = 1.1 + rng() * 3.5, angle = rng() * Math.PI;
      const co = Math.cos(angle), si = Math.sin(angle), amplitude = .6 + rng() * .8;
      for (const i of cells) {
        const p = point(i), dx = p.x - cx, dy = p.y - cy;
        const a = (dx * co + dy * si) / sx, b = (-dx * si + dy * co) / sy;
        values[i] += amplitude * Math.exp(-(a * a + b * b) / 2);
      }
    }
    for (const i of cells) values[i] += rng() * .08;
    return values;
  };
  const rocks = field(38), targetRocks = Math.round(cells.length * profile.rockDensity);
  let rockCount = 0;
  for (const i of [...cells].sort((a, b) => rocks[b] - rocks[a])) {
    if (protectedCells.has(i)) continue;
    solid[i] = 1;
    if (connected(cells.length - rockCount - 1) && (!knobs.safeLoops || hasLoops())) rockCount++; else solid[i] = 0;
    if (rockCount === targetRocks) break;
  }
  if (rockCount !== targetRocks) throw Error('Cannot satisfy connected terrain density');
  const grass = field(30), open = cells.filter(i => !solid[i]);
  const grassCount = Math.round(open.length * profile.grassDensity);
  grass[startIndex] = Infinity;
  const cover = new Set([...open].sort((a, b) => grass[b] - grass[a]).slice(0, grassCount));
  const tiles: Tile[][] = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    const i = y * width + x; return solid[i] ? 'rock' : cover.has(i) ? 'grass' : 'ground';
  }));
  tiles[0][exit.x] = 'exit';
  const id = 'direct-' + species + '-' + difficulty + '-' + seed;
  const level: Level = { id, name: 'Woodland ' + difficulty, subtitle: profile.vibe, intro: 'The northern trail leads onward.',
    width, height, start, exits: [exit], tiles, food: [], beetles: [], prey: [], snakes: [] };
  const pool = shuffle(open.map(point).filter(p => distance(p, start) > 1), rng);
  const remove = (p: Point) => { pool.splice(pool.findIndex(q => key(q) === key(p)), 1); return p; };
  // Stable top-k selection preserves the old sorted choice and RNG sequence without sorting every cell.
  const pick = (points: Point[], cost: (p: Point) => number, limit: number): Point => {
    const best: { p: Point; cost: number }[] = [];
    for (const p of points) {
      const value = cost(p), at = best.findIndex(b => value < b.cost);
      if (at >= 0) { best.splice(at, 0, { p, cost: value }); if (best.length > limit) best.pop(); }
      else if (best.length < limit) best.push({ p, cost: value });
    }
    return best[Math.floor(rng() * best.length)].p;
  };
  const territory = (origin: Point, radius: number): Point[] => {
    const result = [origin], seen = new Set([key(origin)]); let head = 0;
    while (head < result.length) {
      const p = result[head++];
      for (const j of adjacent(index(p))) {
        const q = point(j);
        if (!solid[j] && distance(q, origin) <= radius && !seen.has(key(q))) { seen.add(key(q)); result.push(q); }
      }
    }
    return result;
  };
  for (let n = 0; n < profile.predators; n++) {
    const targetY = 2 + (height - 5) * ((n + .5) / profile.predators) * knobs.depth;
    const side = (exit.x < width / 2) !== !!(n % 2) ? .75 : .25;
    const targetX = 1 + (width - 3) * side;
    const candidates = pool.filter(p => distance(p, start) >= 7 && distance(p, exit) >= 3
      && (!knobs.shelter || (left ? p.x >= Math.max(7, Math.floor(width * .60)) : p.x <= Math.min(width - 8, Math.ceil(width * .40)))));
    const rank = (p: Point) => Math.abs(p.y - targetY) + knobs.placementSpread * Math.abs(p.x - targetX) + level.snakes.reduce((sum, s) => sum + Math.max(0, 5 - distance(s.start, p)) * 2, 0);
    if (!candidates.length) throw Error('Insufficient predator placement space');
    const position = remove(pick(candidates, rank, 5));
    const roam = shuffle(territory(position, profile.patrolRadius).filter(p => key(p) !== key(position)
      && (!knobs.shelter || (left ? p.x >= Math.max(7, Math.floor(width * .60)) : p.x <= Math.min(width - 8, Math.ceil(width * .40))))), rng);
    roam.sort((a, b) => distance(b, position) - distance(a, position));
    level.snakes.push({ id: id + ':predator:' + n, start: position, patrol: [position, ...roam.slice(0, 3)] });
  }
  const sectors = shuffle(Array.from({ length: 9 }, (_, i) => i), rng); let foodIndex = 0;
  const patrolPoints = level.snakes.flatMap(s => s.patrol);
  const exposure = new Float64Array(size), nearestPatrol = new Float64Array(size), nearestStart = new Float64Array(size);
  for (const p of pool) {
    const i = index(p);
    exposure[i] = Math.min(...patrolPoints.map(t => squareDistance(p, t)));
    nearestPatrol[i] = Math.min(...patrolPoints.map(t => distance(p, t)));
    nearestStart[i] = Math.min(...level.snakes.map(s => squareDistance(p, s.start)));
  }
  const take = (risky: boolean): Point => {
    if (!pool.length) throw Error('Food exceeds available terrain');
    const eligible = knobs.shelter ? pool.filter(p => risky
      ? (left ? p.x > width / 2 : p.x < width / 2) && exposure[index(p)] <= 3 && nearestStart[index(p)] >= 2
      : exposure[index(p)] >= 4) : pool;
    if (!eligible.length) throw Error('Insufficient foraging region');
    if (knobs.foodSpread) {
      const sector = sectors[foodIndex++ % sectors.length];
      const target = { x: 1 + ((sector % 3 + .5) / 3) * (width - 3), y: 1 + ((Math.floor(sector / 3) + .5) / 3) * (height - 3) };
      const cost = (p: Point) => distance(p, target) + (risky ? nearestPatrol[index(p)] * .7 : 0);
      return remove(pick(eligible, cost, 4));
    }
    if (risky) {
      const targets = level.snakes.flatMap(s => s.patrol);
      const candidates = eligible.filter(p => targets.some(t => distance(p, t) <= 3));
      if (candidates.length) return remove(candidates[Math.floor(rng() * candidates.length)]);
    }
    return remove(eligible[eligible.length - 1]);
  };
  const inventory = foodInventory(species, width, height);
  if (species === 'mouse') {
    for (const kind of ['berry', 'seed'] as const) for (let i = 0; i < inventory[kind]!; i++)
      level.food.push({ ...take(i < Math.round(inventory[kind]! * profile.guarded)), id: id + ':' + kind + ':' + i, kind });
    for (let i = 0; i < inventory.beetle!; i++) level.beetles.push({ ...take(i < Math.round(inventory.beetle! * profile.guarded)), id: id + ':beetle:' + i });
  } else {
    for (let i = 0; i < inventory.egg!; i++) level.food.push({ ...take(i < Math.round(inventory.egg! * profile.guarded)), id: id + ':egg:' + i, kind: 'egg' });
    for (const kind of ['mouse', 'lizard'] as const) for (let i = 0; i < inventory[kind]!; i++)
      level.prey!.push({ ...take(i < Math.round(inventory[kind]! * profile.guarded)), id: id + ':' + kind + ':' + i, kind });
  }
  const errors = validateMap(level);
  if (errors.length) throw Error(errors.join(', '));
  return { species, difficulty, seed, level, foodValue: foodValue(level), profile, rockCount, grassCount, escapeRoute };
}

/** Integer apportionment: nearest total item density, then nearest total food-value density. */
export function foodInventory(species: Species, width: number, height: number): Partial<Record<'berry' | 'seed' | 'beetle' | 'egg' | 'mouse' | 'lizard', number>> {
  const names = species === 'mouse' ? ['berry', 'seed', 'beetle'] as const : ['egg', 'mouse', 'lizard'] as const;
  const bases = species === 'mouse' ? [10, 2, 2] : [6, 2, 2], values = species === 'mouse' ? [10, 5, 25] : [10, 30, 20];
  const scale = width * height / (species === 'mouse' ? 192 : 280);
  const target = Math.round(bases.reduce((n, v) => n + v, 0) * scale);
  let best = Infinity, counts: number[] = [];
  for (let mask = 0; mask < 8; mask++) {
    const candidate = bases.map((v, i) => Math.floor(v * scale) + ((mask >> i) & 1));
    if (candidate.reduce((n, v) => n + v, 0) !== target) continue;
    const error = Math.abs(candidate.reduce((n, v, i) => n + v * values[i], 0) - 160 * scale)
      + candidate.reduce((n, v, i) => n + Math.abs(v - bases[i] * scale), 0) * .001;
    if (error < best) { best = error; counts = candidate; }
  }
  if (!counts.length) throw Error('Invalid food apportionment');
  return Object.fromEntries(names.map((name, i) => [name, counts[i]]));
}
export interface EscapeCertificate { actions: Action[]; turns: number }

export function generateDirectTrip(species: Species, start: number, seeds: readonly number[], knobs: Knobs = DEFAULT_KNOBS): DirectMap[] {
  if (seeds.length !== 3 || new Set(seeds).size !== 3 || start > 98) throw Error('A trip needs three distinct seeds and difficulties up to 100');
  return seeds.map((seed, i) => generateDirect(species, start + i, seed, knobs));
}
