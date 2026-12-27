import { distance, key, neighbors, VALUES } from '../game/engine';
import type { GameEngine } from '../game/engine';
import type { Action, FoodKind, GameState, Point, Species, Tile } from '../game/types';
import { random } from './random';

export interface Observation {
  width: number; height: number; tiles: (Tile | null)[][];
  position: Point; turn: number; hidden: boolean; charge: number;
  visible: string[]; food: (Point & { kind: FoodKind })[];
  predators: { from: Point; to: Point | null }[]; pounces: Point[];
}
export function observe(engine: GameEngine, state: GameState, oracle = false): Observation {
  const level = engine.levelOf(state), visible = oracle
    ? new Set(level.tiles.flatMap((r, y) => r.map((_, x) => key({ x, y })))) : engine.visibleTiles(state);
  const known = oracle ? visible : new Set(state.seen);
  return { width: level.width, height: level.height,
    tiles: level.tiles.map((r, y) => r.map((tile, x) => known.has(key({ x, y })) ? tile : null)),
    position: { ...state.mouse }, turn: state.turn, hidden: state.hidden, charge: state.stillTurns ?? 0,
    visible: [...visible],
    food: [...state.food, ...state.beetles.map(b => ({ ...b, kind: 'beetle' as const })), ...(state.prey ?? [])]
      .filter(p => visible.has(key(p))).map(p => ({ x: p.x, y: p.y, kind: p.kind })),
    predators: engine.planSnakes(state).filter(p => visible.has(key(p.from))).map(p => ({ from: p.from, to: p.to })),
    pounces: engine.pounceTargets(state).filter(p => visible.has(key(p))),
  };
}
class Heap {
  private items: { index: number; cost: number }[] = [];
  push(item: { index: number; cost: number }): void {
    this.items.push(item); let i = this.items.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (this.items[p].cost <= item.cost) break; this.items[i] = this.items[p]; i = p; }
    this.items[i] = item;
  }
  pop(): { index: number; cost: number } | undefined {
    const first = this.items[0], last = this.items.pop();
    if (!this.items.length || !last) return first;
    let i = 0;
    while (2 * i + 1 < this.items.length) {
      let c = 2 * i + 1;
      if (c + 1 < this.items.length && this.items[c + 1].cost < this.items[c].cost) c++;
      if (this.items[c].cost >= last.cost) break;
      this.items[i] = this.items[c]; i = c;
    }
    this.items[i] = last; return first;
  }
}
export const PLAYER_VERSION = 'visible-forager-v1';
export const PROFILES = [
  { name: 'careful', risk: 8, lapse: .01, effort: .22 },
  { name: 'balanced', risk: 3, lapse: .025, effort: .40 },
  { name: 'ambitious', risk: 1, lapse: .04, effort: .65 },
] as const;

/** Same policy mixture and effort at ALL tiers. Only Observation reaches the policy:
 * no hidden animals, future states, difficulty number, generator seed or food budget.
 * Oracle mode is a separate feasibility diagnostic, NEVER a difficulty observation.
 */
export function createPlayer(species: Species, seed: number, profileIndex: number, oracle = false, exitOnly = false) {
  const rng = random(seed), profile = exitOnly ? { name: 'exit', risk: 12, lapse: 0, effort: 0 } : PROFILES[profileIndex % PROFILES.length];
  const remembered = new Map<string, Point & { kind: FoodKind }>(), visits = new Map<string, number>();
  return (o: Observation): Action => {
    const index = (p: Point) => p.y * o.width + p.x;
    const point = (i: number): Point => ({ x: i % o.width, y: Math.floor(i / o.width) });
    const valid = (p: Point) => p.x >= 0 && p.y >= 0 && p.x < o.width && p.y < o.height;
    for (const k of o.visible) remembered.delete(k);
    for (const food of o.food) remembered.set(key(food), food);
    visits.set(key(o.position), (visits.get(key(o.position)) ?? 0) + 1);
    const lapse = !oracle && rng() < profile.lapse;
    const danger = (p: Point): number => {
      if (o.predators.some(s => key(s.from) === key(p))) return 1e7;
      if (!lapse && o.predators.some(s => s.to && key(s.to) === key(p))) return 1e5;
      return o.predators.reduce((n, s) => n + Math.max(0, 4 - distance(p, s.to ?? s.from)) * (lapse ? 0 : profile.risk), 0);
    };
    const returning = exitOnly || (!oracle && o.turn >= o.width * o.height * profile.effort);
    const costs = Array<number>(o.width * o.height).fill(Infinity);
    const first = Array<number>(costs.length).fill(-1), queue = new Heap();
    costs[index(o.position)] = 0; queue.push({ index: index(o.position), cost: 0 });
    for (let next = queue.pop(); next; next = queue.pop()) {
      if (next.cost !== costs[next.index]) continue;
      for (const p of neighbors(point(next.index))) {
        if (!valid(p) || !o.tiles[p.y][p.x] || o.tiles[p.y][p.x] === 'rock') continue;
        const j = index(p), cost = next.cost + 1 + danger(p) + Math.min(20, visits.get(key(p)) ?? 0) * .15;
        if (cost < costs[j]) { costs[j] = cost; first[j] = next.index === index(o.position) ? j : first[next.index]; queue.push({ index: j, cost }); }
      }
    }
    const foods = [...remembered.values()].filter(p => Number.isFinite(costs[index(p)]) && first[index(p)] >= 0);
    foods.sort((a, b) => VALUES[b.kind] / (costs[index(b)] + 2) - VALUES[a.kind] / (costs[index(a)] + 2));
    let goal: Point | undefined;
    if (!returning && foods.length && (oracle || VALUES[foods[0].kind] / (costs[index(foods[0])] + 2) > .6)) goal = foods[0];
    if (species === 'snake' && !returning) {
      const pounces = o.pounces.filter(p => danger(p) < 1e4 && (distance(p, o.position) !== 2 || p.x !== o.position.x && p.y !== o.position.y
        || danger({ x: (p.x + o.position.x) / 2, y: (p.y + o.position.y) / 2 }) < 1e4));
      pounces.sort((a, b) => (VALUES[remembered.get(key(b))?.kind ?? 'egg'] - danger(b)) - (VALUES[remembered.get(key(a))?.kind ?? 'egg'] - danger(a)));
      if (pounces.length) return { type: 'pounce', dx: pounces[0].x - o.position.x, dy: pounces[0].y - o.position.y };
      if (o.charge < 2 && o.tiles[o.position.y][o.position.x] === 'grass' && danger(o.position) < 1
        && o.food.some(p => ['mouse', 'lizard'].includes(p.kind) && distance(p, o.position) >= 2 && distance(p, o.position) <= 3)) return { type: 'hide' };
    }
    const exits: Point[] = [], frontiers: { p: Point; cost: number }[] = [];
    for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) {
      const p = { x, y }, i = index(p);
      if (!Number.isFinite(costs[i]) || first[i] < 0) continue;
      if (o.tiles[y][x] === 'exit') exits.push(p);
      else if (o.tiles[y][x] !== 'rock' && neighbors(p).some(q => valid(q) && o.tiles[q.y][q.x] === null))
        frontiers.push({ p, cost: costs[i] + (returning ? y * 1.5 : 0) + rng() * .3 });
    }
    exits.sort((a, b) => costs[index(a)] - costs[index(b)]);
    frontiers.sort((a, b) => a.cost - b.cost);
    if (!goal) goal = returning && exits.length ? exits[0] : frontiers[0]?.p ?? exits[0];
    if (goal) {
      const next = point(first[index(goal)]);
      if (danger(next) >= 1e4 && danger(o.position) < 1e4) return { type: o.tiles[o.position.y][o.position.x] === 'grass' ? 'hide' : 'wait' };
      return { type: 'move', dx: next.x - o.position.x, dy: next.y - o.position.y };
    }
    const escape = neighbors(o.position).filter(p => valid(p) && o.tiles[p.y][p.x] && o.tiles[p.y][p.x] !== 'rock').sort((a, b) => danger(a) - danger(b));
    if (escape.length && danger(o.position) >= 1e4) return { type: 'move', dx: escape[0].x - o.position.x, dy: escape[0].y - o.position.y };
    return { type: o.tiles[o.position.y][o.position.x] === 'grass' ? 'hide' : 'wait' };
  };
}
