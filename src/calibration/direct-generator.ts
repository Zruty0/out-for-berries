import type { Action, Level, Point, Species, Tile } from '../game/types';
import { key, distance } from '../game/geometry';
import { foodValue, validateMap } from './generator';
import type { GeneratedMap } from './generator';
import { random, shuffle } from './random';

export const DIRECT_VERSION = 'direct-woodland-experiment-v1';
export interface Knobs {
  growth: number;
  rocks: readonly number[];
  grass: readonly number[];
  guardBase: number;
  guardStep: number;
  patrolBase: number;
  patrolStep: number;
  depth: number;
}
export const DEFAULT_KNOBS: Knobs = {
  growth: 2,
  rocks: [.12, .20, .27, .16, .28],
  grass: [.52, .36, .22, .48, .26],
  guardBase: .15, guardStep: .025,
  patrolBase: 3, patrolStep: .2,
  depth: .75,
};
export interface DirectMap extends GeneratedMap {
  profile: ReturnType<typeof profileFor>;
  rockCount: number;
  grassCount: number;
}
export function profileFor(species: Species, difficulty: number, k: Knobs = DEFAULT_KNOBS) {
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 100) throw Error('Experimental difficulty must be 1–100');
  const step = Math.floor((difficulty - 1) / 5), theme = (difficulty - 1) % 5;
  const width = (species === 'mouse' ? 12 : 14) + step * k.growth;
  const height = (species === 'mouse' ? 16 : 20) + step * k.growth;
  return { width, height, predators: 1 + Math.floor((difficulty - 1) / 3),
    rockDensity: k.rocks[theme], grassDensity: k.grass[theme],
    vibe: ['meadow', 'broken hedge', 'dry outcrops', 'thicket', 'stone garden'][theme],
    guarded: Math.min(.8, k.guardBase + (difficulty - 1) * k.guardStep),
    patrolRadius: k.patrolBase + Math.floor((difficulty - 1) * k.patrolStep),
  };
}

/** Pure construction: no bot, score measurement, candidate selection or difficulty rejection. */
export function generateDirect(species: Species, difficulty: number, seed: number, knobs: Knobs = DEFAULT_KNOBS): DirectMap {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error('Seed must be uint32');
  const profile = profileFor(species, difficulty, knobs), { width, height } = profile, rng = random(seed);
  const start = { x: 1 + Math.floor(rng() * (width - 2)), y: height - 2 };
  const exit = { x: 1 + Math.floor(rng() * (width - 2)), y: 0 };
  const size = width * height, startIndex = start.y * width + start.x;
  const index = (p: Point) => p.y * width + p.x, point = (i: number): Point => ({ x: i % width, y: Math.floor(i / width) });
  const cells: number[] = [];
  const solid = new Uint8Array(size); solid.fill(1);
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) { const i = y * width + x; cells.push(i); solid[i] = 0; }
  const adjacent = (i: number) => [i - width, i + width, i - 1, i + 1];
  const protectedCells = new Set([startIndex, width + exit.x]);
  const visited = new Uint32Array(size), queue = new Int32Array(size); let stamp = 0;
  const connected = (expected: number): boolean => {
    stamp++; let head = 0, tail = 1; queue[0] = startIndex; visited[startIndex] = stamp;
    while (head < tail) for (const j of adjacent(queue[head++])) if (!solid[j] && visited[j] !== stamp) { visited[j] = stamp; queue[tail++] = j; }
    return tail === expected;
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
    if (connected(cells.length - rockCount - 1)) rockCount++; else solid[i] = 0;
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
    const candidates = pool.filter(p => distance(p, start) >= 7 && distance(p, exit) >= 3);
    candidates.sort((a, b) => {
      const rank = (p: Point) => Math.abs(p.y - targetY) + level.snakes.reduce((sum, s) => sum + Math.max(0, 5 - distance(s.start, p)) * 2, 0);
      return rank(a) - rank(b);
    });
    if (!candidates.length) throw Error('Insufficient predator placement space');
    const position = remove(candidates[Math.floor(rng() * Math.min(5, candidates.length))]);
    const roam = shuffle(territory(position, profile.patrolRadius).filter(p => key(p) !== key(position)), rng);
    roam.sort((a, b) => distance(b, position) - distance(a, position));
    level.snakes.push({ id: id + ':predator:' + n, start: position, patrol: [position, ...roam.slice(0, 3)] });
  }
  const take = (): Point => {
    if (!pool.length) throw Error('Food exceeds available terrain');
    if (rng() < profile.guarded) {
      const targets = level.snakes.flatMap(s => s.patrol);
      const candidates = pool.filter(p => targets.some(t => distance(p, t) <= 3));
      if (candidates.length) return remove(candidates[Math.floor(rng() * candidates.length)]);
    }
    return pool.pop()!;
  };
  const scale = width * height / (species === 'mouse' ? 12 * 16 : 14 * 20);
  const count = (base: number) => Math.round(base * scale);
  if (species === 'mouse') {
    for (const kind of ['berry', 'seed'] as const) for (let i = 0; i < count(kind === 'berry' ? 10 : 2); i++)
      level.food.push({ ...take(), id: id + ':' + kind + ':' + i, kind });
    for (let i = 0; i < count(2); i++) level.beetles.push({ ...take(), id: id + ':beetle:' + i });
  } else {
    for (let i = 0; i < count(6); i++) level.food.push({ ...take(), id: id + ':egg:' + i, kind: 'egg' });
    for (const kind of ['mouse', 'lizard'] as const) for (let i = 0; i < count(2); i++)
      level.prey!.push({ ...take(), id: id + ':' + kind + ':' + i, kind });
  }
  const errors = validateMap(level);
  if (errors.length) throw Error(errors.join(', '));
  return { species, difficulty, seed, level, foodValue: foodValue(level), profile, rockCount, grassCount };
}

export interface EscapeCertificate { actions: Action[]; turns: number }
