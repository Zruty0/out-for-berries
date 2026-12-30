import { distance, key, neighbors, passable } from '../game/geometry';
import { foodPoints, VALUES } from '../game/food';
import type { Level, Point, Species, Tile } from '../game/types';
import { random, shuffle } from './random';

export const GENERATOR_VERSION = 'woodland-calibration-v1';
export interface GeneratedMap { species: Species; difficulty: number; seed: number; level: Level; foodValue: number }
export function foodValue(level: Level): number {
  return level.food.reduce((n, f) => n + foodPoints(f.kind,level), 0) + level.beetles.length * VALUES.beetle
    + (level.prey ?? []).reduce((n, p) => n + foodPoints(p.kind,level), 0);
}
export function reachable(level: Level): Set<string> {
  const queue = [level.start], seen = new Set([key(level.start)]);
  for (let i = 0; i < queue.length; i++) for (const p of neighbors(queue[i])) {
    if (passable(level, p) && !seen.has(key(p))) { seen.add(key(p)); queue.push(p); }
  }
  return seen;
}
export function validateMap(level: Level): string[] {
  const errors: string[] = [], seen = reachable(level);
  if (level.tiles.length !== level.height || level.tiles.some(r => r.length !== level.width)) errors.push('dimensions');
  if (!passable(level, level.start) || !level.exits.length || level.exits.some(p => !seen.has(key(p)))) errors.push('exit connectivity');
  const things = [...level.food, ...level.beetles, ...(level.prey ?? []), ...(level.competitors ?? []), ...level.snakes.map(s => s.start)];
  if (new Set(things.map(key)).size !== things.length) errors.push('overlapping occupants');
  if (things.some(p => !seen.has(key(p)) || ['rock', 'exit'].includes(level.tiles[p.y]?.[p.x]) || key(p) === key(level.start))) errors.push('invalid occupants');
  if (level.snakes.some(s => !s.patrol.length || s.patrol.some(p => !seen.has(key(p)) || !passable(level, p) || level.tiles[p.y][p.x] === 'exit'))) errors.push('invalid patrol');
  if (level.snakes.some(s => distance(s.start, level.start) < 7)) errors.push('unsafe opening placement');
  return errors;
}

/** Difficulty affects geometry, cover, predator population and patrol placement ONLY.
 * Same fixed 160-point food inventory at every tier makes raw percentiles directly comparable.
 * Predator patrol waypoints define idle territories; pursuit is the unchanged engine behavior.
 * Prey roam through terrain using their existing rules, not new difficulty-dependent AI.
 */
export function generateMap(species: Species, difficulty: number, seed: number): GeneratedMap {
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 10000) throw Error('Difficulty must be an integer from 1 to 10000');
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error('Seed must be uint32');
  const rng = random(seed), width = species === 'mouse' ? 12 : 14, height = species === 'mouse' ? 16 : 20;
  const pressure = 1 - Math.exp(-(difficulty - 1) / 10);
  const id = 'generated-' + species + '-' + difficulty + '-' + seed;
  const start = { x: 1 + Math.floor(rng() * (width - 2)), y: height - 2 };
  const exit = { x: 1 + Math.floor(rng() * (width - 2)), y: 0 };
  const tiles: Tile[][] = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    if (!x || !y || x === width - 1 || y === height - 1) return 'rock';
    const n = rng();
    return n < .08 + .19 * pressure ? 'rock' : rng() < .38 - .28 * pressure ? 'grass' : 'ground';
  }));
  // Carve a connected, meandering northbound spine; do not reserve it from predators.
  let x = start.x;
  for (let y = start.y; y >= 1; y--) {
    tiles[y][x] = 'ground';
    const next = y === 1 ? exit.x : Math.max(1, Math.min(width - 2, x + Math.floor(rng() * 5) - 2));
    while (x !== next) { x += Math.sign(next - x); tiles[y][x] = 'ground'; }
  }
  tiles[exit.y][exit.x] = 'exit';
  tiles[start.y][start.x] = 'grass';
  const level: Level = { id, name: species + ' difficulty ' + difficulty, subtitle: 'Generated calibration specimen',
    intro: 'The northern trail leads onward.', width, height, tiles, start, exits: [exit], food: [], beetles: [], prey: [], snakes: [] };
  const connected = reachable(level);
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) if (!connected.has(key({ x, y }))) tiles[y][x] = 'rock';
  const cells: Point[] = [];
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) if (passable(level, { x, y }) && distance(start, { x, y }) > 1) cells.push({ x, y });
  const pool = shuffle(cells, rng);
  const take = (): Point => { const p = pool.pop(); if (!p) throw Error('Insufficient connected terrain'); return p; };
  if (species === 'mouse') {
    for (let i = 0; i < 12; i++) level.food.push({ ...take(), id: id + ':food:' + i, kind: i < 10 ? 'berry' : 'seed' });
    for (let i = 0; i < 2; i++) level.beetles.push({ ...take(), id: id + ':beetle:' + i });
  } else {
    for (let i = 0; i < 6; i++) level.food.push({ ...take(), id: id + ':egg:' + i, kind: 'egg' });
    for (let i = 0; i < 4; i++) level.prey!.push({ ...take(), id: id + ':prey:' + i, kind: i < 2 ? 'mouse' : 'lizard' });
  }
  const population = Math.min(18, 1 + Math.floor((difficulty - 1) / 3));
  for (let i = 0; i < population; i++) {
    const candidates = pool.filter(p => distance(p, start) >= 7);
    if (!candidates.length) break;
    // Higher tiers spread territories across the playable space; low tiers favor northern starts.
    candidates.sort((a, b) => a.y - b.y);
    const selection = Math.floor(rng() * Math.max(1, Math.ceil(candidates.length * (.25 + pressure * .75))));
    const position = candidates[selection];
    pool.splice(pool.findIndex(p => key(p) === key(position)), 1);
    const radius = 2 + Math.floor(pressure * 5);
    const territory = shuffle(cells.filter(p => distance(p, position) <= radius), rng);
    const patrol = [position, ...territory.filter(p => key(p) !== key(position)).slice(0, 3)];
    level.snakes.push({ id: id + ':predator:' + i, start: { ...position }, patrol });
  }
  const errors = validateMap(level);
  if (errors.length) throw Error(id + ': ' + errors.join(', '));
  return { species, difficulty, seed, level, foodValue: foodValue(level) };
}
