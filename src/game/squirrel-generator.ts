import { DEFAULT_KNOBS, foodInventory, generateDirect } from '../calibration/direct-generator';
import type { DirectMap } from '../calibration/direct-generator';
import { foodValue, validateMap } from '../calibration/generator';
import { random, shuffle } from '../calibration/random';
import { distance, key, neighbors, passable } from './geometry';
import type { FoodKind, Point } from './types';

// Trip v3 is this exact distribution. Never reinterpret v1/v2 seeds.
export const SQUIRREL_VERSION = 'squirrel-woodland-v1';
export function squirrelInventory(width: number, height: number): Partial<Record<FoodKind, number>> {
  const base = foodInventory('mouse', width, height);
  return { acorn: base.berry, berry: base.seed, mushroom: base.beetle };
}
export function generateSquirrel(difficulty: number, seed: number): DirectMap {
  const base = generateDirect('mouse', difficulty, seed, { ...DEFAULT_KNOBS, predatorBase: 2 });
  const level = structuredClone(base.level), rng = random((seed ^ 0x51ab72) >>> 0);
  const id = 'squirrel-v1-' + difficulty + '-' + seed;
  level.id = id; level.subtitle = 'Oak woodland';
  level.intro = 'Climb trees to escape foxes. Watch for owls.';
  level.food = [
    ...level.food.map((f, i) => ({ ...f, id: id + ':food:' + i, kind: f.kind === 'berry' ? 'acorn' as const : 'berry' as const })),
    ...level.beetles.map((f, i) => ({ x: f.x, y: f.y, id: id + ':mushroom:' + i, kind: 'mushroom' as const })),
  ];
  level.beetles = []; level.prey = [];
  const open: Point[] = [];
  for (let y = 1; y < level.height - 1; y++) for (let x = 1; x < level.width - 1; x++)
    if (passable(level, { x, y })) open.push({ x, y });
  const left = level.start.x < level.width / 2;
  const territory = open.filter(p => left ? p.x >= Math.max(7, Math.floor(level.width * .60)) : p.x <= Math.min(level.width - 8, Math.ceil(level.width * .40)));
  level.snakes = level.snakes.map((s, i) => {
    const far = shuffle(territory, rng).sort((a,b) => distance(b,s.start) - distance(a,s.start));
    return { ...s, id: id + ':predator:' + i, kind: i % 3 === 1 ? 'owl' : 'fox',
      patrol: [{ ...s.start }, ...far.slice(0, 2)] };
  });
  // Fixed tree count for each level/area. Disperse refuges using ground-path distance.
  // Start at a tree, so the new action is available immediately. No canopy network.
  const occupied = new Set([...level.food, ...level.snakes.map(s => s.start)].map(key));
  const candidates = shuffle(open.filter(p => level.tiles[p.y][p.x] === 'ground' && !occupied.has(key(p))), rng);
  const count = Math.round(open.length * .12), distances = new Map<string, number>();
  const addTree = (tree: Point) => {
    level.tiles[tree.y][tree.x] = 'tree'; distances.set(key(tree), 0);
    const queue = [tree];
    for (let i = 0; i < queue.length; i++) for (const p of neighbors(queue[i])) {
      const d = distances.get(key(queue[i]))! + 1;
      if (passable(level,p) && d < (distances.get(key(p)) ?? Infinity)) { distances.set(key(p),d); queue.push(p); }
    }
  };
  if (candidates.length < count - 1) throw Error('Insufficient tree sites');
  addTree(level.start);
  for (let n = 1; n < count; n++) {
    let at = 0;
    for (let i = 1; i < candidates.length; i++)
      if (distances.get(key(candidates[i]))! > distances.get(key(candidates[at]))!) at = i;
    addTree(candidates.splice(at,1)[0]);
  }
  const errors = validateMap(level);
  if (errors.length) throw Error(errors.join(', '));
  return { ...base, species: 'squirrel', level, foodValue: foodValue(level),
    grassCount: level.tiles.flat().filter(t => t === 'grass').length };
}
export function generateSquirrelTrip(start: number, seeds: readonly number[]): DirectMap[] {
  if (!Number.isInteger(start) || start < 1 || start > 98 || seeds.length !== 3 || new Set(seeds).size !== 3)
    throw Error('Invalid squirrel trip');
  return seeds.map((seed,i) => generateSquirrel(start+i,seed));
}
