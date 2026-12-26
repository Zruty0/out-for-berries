import { LEVELS } from './levels';
import type { Action, GameState, Level, Point, Receipt, Snake, Tally, Transition } from './types';

export const SIGHT = 3;
export const VALUES = { berry: 10, seed: 5, beetle: 25 } as const;
export const key = (p: Point): string => p.x + ',' + p.y;
export const same = (a: Point, b: Point): boolean => a.x === b.x && a.y === b.y;
export const distance = (a: Point, b: Point): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const levelOf = (state: GameState): Level => LEVELS[state.levelIndex];
export const tileAt = (level: Level, p: Point) => level.tiles[p.y]?.[p.x];
export const passable = (level: Level, p: Point): boolean => !!tileAt(level, p) && tileAt(level, p) !== 'rock';
export const neighbors = (p: Point): Point[] => [{ x: p.x, y: p.y - 1 }, { x: p.x + 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x - 1, y: p.y }];
const emptyTally = (): Tally => ({ berry: 0, seed: 0, beetle: 0 });

/** Supercover line of sight: opaque corners cannot be peeked through diagonally. */
export function lineOfSight(level: Level, from: Point, to: Point): boolean {
  let x = from.x, y = from.y;
  const dx = to.x - from.x, dy = to.y - from.y;
  const nx = Math.abs(dx), ny = Math.abs(dy);
  const sx = Math.sign(dx), sy = Math.sign(dy);
  let ix = 0, iy = 0;
  while (ix < nx || iy < ny) {
    const decision = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx;
    if (decision === 0) {
      if (tileAt(level, { x: x + sx, y }) === 'rock' || tileAt(level, { x, y: y + sy }) === 'rock') return false;
      x += sx; y += sy; ix++; iy++;
    } else if (decision < 0) { x += sx; ix++; }
    else { y += sy; iy++; }
    if (x === to.x && y === to.y) return true;
    if (tileAt(level, { x, y }) === 'rock') return false;
  }
  return true;
}

export function visibleTiles(state: GameState): Set<string> {
  const level = levelOf(state), result = new Set<string>();
  for (let y = Math.max(0, state.mouse.y - SIGHT); y <= Math.min(level.height - 1, state.mouse.y + SIGHT); y++) {
    for (let x = Math.max(0, state.mouse.x - SIGHT); x <= Math.min(level.width - 1, state.mouse.x + SIGHT); x++) {
      const p = { x, y };
      if (lineOfSight(level, state.mouse, p)) result.add(key(p));
    }
  }
  return result;
}
function reveal(state: GameState): void {
  state.seen = [...new Set([...state.seen, ...visibleTiles(state)])].sort();
}
function beginLevel(index: number, completed: Receipt[], retries: number): GameState {
  const level = LEVELS[index];
  const state: GameState = {
    version: 1, levelIndex: index, status: 'playing', mouse: { ...level.start },
    hidden: false, turn: 0, retries, food: structuredClone(level.food),
    beetles: structuredClone(level.beetles),
    snakes: level.snakes.map(s => ({ ...s.start, id: s.id, patrolIndex: 1 % s.patrol.length, lastSeen: null, searchTurns: 0, alert: false })),
    seen: [], levelScore: 0, tally: emptyTally(), completed: structuredClone(completed),
    message: level.intro,
  };
  reveal(state);
  return state;
}
export const newGame = (): GameState => beginLevel(0, [], 0);
export const totalScore = (state: GameState): number => state.completed.reduce((sum, r) => sum + r.score, 0) + (state.status === 'playing' || state.status === 'caught' ? state.levelScore : 0);
export const canHide = (state: GameState): boolean => state.status === 'playing' && tileAt(levelOf(state), state.mouse) === 'grass';

/** One shortest-path step. The fixed neighbor order makes replays deterministic. */
export function pathStep(level: Level, start: Point, target: Point, blocked: Set<string> = new Set()): Point | null {
  if (same(start, target)) return null;
  const queue = [{ p: start, first: null as Point | null }];
  const visited = new Set([key(start)]);
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    for (const p of neighbors(current.p)) {
      if (!passable(level, p) || visited.has(key(p)) || blocked.has(key(p))) continue;
      const first = current.first ?? p;
      if (same(p, target)) return first;
      visited.add(key(p)); queue.push({ p, first });
    }
  }
  return null;
}
function catchMouse(state: GameState): void {
  state.status = 'caught'; state.hidden = false;
  state.message = 'Caught in the open. Retry this trail; your earlier trails are safe.';
}
export interface SnakePlan {
  id: string;
  from: Point;
  to: Point | null;
  target: Point;
  seesMouse: boolean;
  resting: boolean;
  spotting: boolean;
}
export function snakeSeesMouse(state: GameState, snake: Snake): boolean {
  const observed = snake.lastSeen !== null && same(snake.lastSeen, state.mouse);
  return distance(snake, state.mouse) <= 4 && lineOfSight(levelOf(state), snake, state.mouse) && (!state.hidden || observed);
}
/** Shared by the preview and execution. Plans commit BEFORE the player's next action.
 * Simulate snake reservations in execution order so arrows cannot promise colliding moves.
 * Derived from the existing save, so old v1 saves remain usable with no migration.
 */
export function planSnakes(state: GameState): SnakePlan[] {
  if (state.status !== 'playing') return [];
  const level = levelOf(state), snakes = structuredClone(state.snakes), plans: SnakePlan[] = [];
  for (const snake of snakes) {
    const seesMouse = snakeSeesMouse(state, snake);
    const resting = (state.turn + 1) % 4 === 0;
    const spotting = seesMouse && snake.lastSeen === null;
    const definition = level.snakes.find(s => s.id === snake.id)!;
    const target = seesMouse ? state.mouse : snake.lastSeen ?? definition.patrol[snake.patrolIndex];
    const blocked = new Set([...snakes.filter(s => s.id !== snake.id), ...state.beetles, ...level.exits].map(key));
    const to = resting || spotting ? null : pathStep(level, snake, target, blocked);
    plans.push({ id: snake.id, from: { x: snake.x, y: snake.y }, to, target: { ...target }, seesMouse, resting, spotting });
    if (to) { snake.x = to.x; snake.y = to.y; }
  }
  return plans;
}
function moveSnakes(state: GameState, plans: SnakePlan[]): void {
  const level = levelOf(state);
  for (const snake of state.snakes) {
    const plan = plans.find(p => p.id === snake.id)!;
    const wasHunting = snake.lastSeen !== null;
    // Remember a sighting even if the mouse dodges out of sight during this turn.
    if (plan.seesMouse) { snake.lastSeen = { ...plan.target }; snake.searchTurns = 4; }
    if (plan.to) { snake.x = plan.to.x; snake.y = plan.to.y; }
    if (same(snake, state.mouse)) { catchMouse(state); return; }
    const detects = snakeSeesMouse(state, snake);
    snake.alert = detects; // actual post-move sight, not a stale pre-move indicator
    if (detects) {
      snake.lastSeen = { ...state.mouse }; snake.searchTurns = 4;
      if (!wasHunting) state.message = 'A snake spots you! Its red arrow shows the next step.';
    } else if (snake.lastSeen) {
      if (!plan.resting) snake.searchTurns--;
      if (same(snake, snake.lastSeen) || snake.searchTurns <= 0) {
        snake.lastSeen = null; snake.searchTurns = 0;
      }
    } else {
      const definition = level.snakes.find(s => s.id === snake.id)!;
      if (same(snake, plan.target)) snake.patrolIndex = (snake.patrolIndex + 1) % definition.patrol.length;
    }
  }
}
function moveBeetles(state: GameState): void {
  const level = levelOf(state);
  // Beetles pause every other turn: catching one is a deliberate pursuit, not an endless chase.
  if (state.turn % 2 === 0) return;
  for (let i = 0; i < state.beetles.length; i++) {
    const beetle = state.beetles[i];
    const occupied = new Set([...state.snakes, ...state.beetles.filter(b => b.id !== beetle.id), state.mouse].map(key));
    const options = neighbors(beetle).filter(p => passable(level, p) && tileAt(level, p) !== 'exit' && !occupied.has(key(p)));
    if (!options.length) continue;
    let target: Point;
    if (distance(beetle, state.mouse) <= 3 && !state.hidden) {
      options.sort((a, b) => distance(b, state.mouse) - distance(a, state.mouse));
      if (distance(options[0], state.mouse) <= distance(beetle, state.mouse)) continue;
      target = options[0];
    } else target = options[(state.turn + i) % options.length];
    beetle.x = target.x; beetle.y = target.y;
  }
}
function collect(state: GameState): void {
  for (const food of state.food.filter(f => same(f, state.mouse))) {
    state.tally[food.kind]++; state.levelScore += VALUES[food.kind];
    state.message = food.kind === 'berry' ? 'A berry for the little ones. +10' : 'Seeds in your satchel. +5';
  }
  state.food = state.food.filter(f => !same(f, state.mouse));
  const beetle = state.beetles.find(b => same(b, state.mouse));
  if (beetle) { state.tally.beetle++; state.levelScore += VALUES.beetle; state.message = 'Caught a beetle! A proper dinner. +25'; }
  state.beetles = state.beetles.filter(b => !same(b, state.mouse));
}
export function act(original: GameState, action: Action): Transition {
  if (action.type === 'retry') {
    if (original.status !== 'caught') return { state: original, accepted: false };
    return { state: beginLevel(original.levelIndex, original.completed, original.retries + 1), accepted: true };
  }
  if (action.type === 'continue') {
    if (original.status !== 'between') return { state: original, accepted: false };
    return { state: beginLevel(original.levelIndex + 1, original.completed, original.retries), accepted: true };
  }
  if (original.status !== 'playing') return { state: original, accepted: false };
  const level = levelOf(original);
  if (action.type === 'move') {
    if (!Number.isInteger(action.dx) || !Number.isInteger(action.dy) || Math.abs(action.dx) + Math.abs(action.dy) !== 1) return { state: original, accepted: false };
    if (!passable(level, { x: original.mouse.x + action.dx, y: original.mouse.y + action.dy })) return { state: original, accepted: false };
  }
  if (action.type === 'hide' && !canHide(original)) return { state: original, accepted: false };
  const plans = planSnakes(original);
  const state = structuredClone(original);
  state.turn++;
  if (action.type === 'move') {
    state.mouse.x += action.dx; state.mouse.y += action.dy; state.hidden = false;
    state.message = 'A small step closer to home.';
    if (state.snakes.some(s => same(s, state.mouse))) catchMouse(state);
    else {
      collect(state);
      if (tileAt(level, state.mouse) === 'exit') {
        state.completed.push({ levelId: level.id, score: state.levelScore, food: { ...state.tally }, turns: state.turn });
        state.status = state.levelIndex === LEVELS.length - 1 ? 'won' : 'between';
        state.message = state.status === 'won' ? 'Home. They heard you coming.' : 'One trail behind you. A little closer to home.';
      }
    }
  } else if (action.type === 'hide') {
    state.hidden = true;
    state.message = 'Still as a leaf. Moving will reveal you; waiting keeps you hidden.';
  } else state.message = state.hidden ? 'You stay hidden while the woodland moves.' : 'You wait. The woodland takes a turn.';
  if (state.status === 'playing') { moveSnakes(state, plans); if (state.status === 'playing') moveBeetles(state); }
  reveal(state);
  return { state, accepted: true };
}

/** Direction to the closest reachable exit, without revealing the map. */
export function exitHint(state: GameState): string {
  const exits = levelOf(state).exits;
  const closest = [...exits].sort((a, b) => distance(a, state.mouse) - distance(b, state.mouse))[0];
  const dx = closest.x - state.mouse.x, dy = closest.y - state.mouse.y;
  return (dy < 0 ? 'N' : dy > 0 ? 'S' : '') + (dx < 0 ? 'W' : dx > 0 ? 'E' : '') || 'Here';
}
export function nearbyThreat(state: GameState): boolean {
  return state.snakes.some(s => distance(s, state.mouse) <= 5);
}
export function tallyScore(tally: Tally): number {
  return tally.berry * VALUES.berry + tally.seed * VALUES.seed + tally.beetle * VALUES.beetle;
}
