import { LEVELS } from './levels';
import { key, levelOf, passable, same, tallyScore, tileAt, totalScore, visibleTiles } from './engine';
import type { GameState, Level, Point, Tally } from './types';

export const SAVE_KEY = 'out-for-berries:run:v1';
export const BEST_KEY = 'out-for-berries:best:v1';
export interface Store { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const integer = (v: unknown, max = 1_000_000_000): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max;
function point(v: unknown, level: Level): v is Point {
  return object(v) && integer(v.x, level.width - 1) && integer(v.y, level.height - 1) && passable(level, v as unknown as Point);
}
function tally(v: unknown, level: Level): v is Tally {
  return object(v) && integer(v.berry, level.food.filter(f => f.kind === 'berry').length)
    && integer(v.seed, level.food.filter(f => f.kind === 'seed').length) && integer(v.beetle, level.beetles.length);
}
const unique = (a: { id: string }[]): boolean => new Set(a.map(v => v.id)).size === a.length;
export const MAX_SCORE = LEVELS.reduce((sum, l) => sum + l.food.reduce((n, f) => n + (f.kind === 'berry' ? 10 : 5), 0) + l.beetles.length * 25, 0);

/** Treat localStorage as untrusted input, including old/incomplete game versions. */
export function decodeSave(raw: string): GameState | null {
  try {
    if (raw.length > 100_000) return null;
    const v: unknown = JSON.parse(raw);
    if (!object(v) || v.version !== 1 || !integer(v.levelIndex, LEVELS.length - 1)) return null;
    const level = LEVELS[v.levelIndex];
    if (!['playing', 'caught', 'between', 'won'].includes(String(v.status))) return null;
    if (!point(v.mouse, level) || typeof v.hidden !== 'boolean' || !integer(v.turn) || !integer(v.retries) || !integer(v.levelScore, MAX_SCORE)) return null;
    if (!tally(v.tally, level) || tallyScore(v.tally) !== v.levelScore) return null;
    if (typeof v.message !== 'string' || v.message.length > 400) return null;
    if (!Array.isArray(v.food) || v.food.length > level.food.length || !v.food.every(f => object(f) && level.food.some(initial => initial.id === f.id && initial.kind === f.kind && same(initial, f as unknown as Point)))) return null;
    if (!Array.isArray(v.beetles) || v.beetles.length > level.beetles.length || !v.beetles.every(b => object(b) && point(b, level) && level.beetles.some(initial => initial.id === b.id) && tileAt(level, b as unknown as Point) !== 'exit')) return null;
    if (!Array.isArray(v.snakes) || v.snakes.length !== level.snakes.length || !v.snakes.every(s => {
      if (!object(s) || !point(s, level)) return false;
      const initial = level.snakes.find(a => a.id === s.id);
      return !!initial && integer(s.patrolIndex, initial.patrol.length - 1) && integer(s.searchTurns, 4)
        && (s.lastSeen === null || point(s.lastSeen, level)) && typeof s.alert === 'boolean' && tileAt(level, s as unknown as Point) !== 'exit';
    })) return null;
    if (!Array.isArray(v.seen) || v.seen.length > level.width * level.height || !v.seen.every(k => typeof k === 'string' && /^(?:[0-9]|1[01]),(?:[0-9]|1[0-5])$/.test(k)) || new Set(v.seen).size !== v.seen.length) return null;
    if (!Array.isArray(v.completed) || v.completed.length > LEVELS.length || !v.completed.every((r, i) => object(r) && r.levelId === LEVELS[i].id && tally(r.food, LEVELS[i]) && r.score === tallyScore(r.food) && integer(r.turns) && r.turns > 0)) return null;
    const state = v as unknown as GameState;
    if (!unique(state.food) || !unique(state.beetles) || !unique(state.snakes)) return null;
    if (new Set([...state.beetles, ...state.snakes].map(key)).size !== state.beetles.length + state.snakes.length) return null;
    if (state.food.filter(f => f.kind === 'berry').length + state.tally.berry !== level.food.filter(f => f.kind === 'berry').length
      || state.food.filter(f => f.kind === 'seed').length + state.tally.seed !== level.food.filter(f => f.kind === 'seed').length
      || state.beetles.length + state.tally.beetle !== level.beetles.length) return null;
    const ended = state.status === 'between' || state.status === 'won';
    if (state.completed.length !== state.levelIndex + (ended ? 1 : 0)) return null;
    if ((state.status === 'won' && state.levelIndex !== LEVELS.length - 1) || (state.status === 'between' && state.levelIndex === LEVELS.length - 1)) return null;
    if (ended !== (tileAt(level, state.mouse) === 'exit')) return null;
    if (ended && (state.completed.at(-1)!.score !== state.levelScore || JSON.stringify(state.completed.at(-1)!.food) !== JSON.stringify(state.tally) || state.completed.at(-1)!.turns !== state.turn)) return null;
    if (state.hidden && tileAt(level, state.mouse) !== 'grass') return null;
    if (state.status !== 'caught' && state.snakes.some(s => same(s, state.mouse))) return null;
    if ([...visibleTiles(state)].some(k => !state.seen.includes(k))) return null;
    return structuredClone(state);
  } catch { return null; }
}
export function loadRun(storage: Store): { state: GameState | null; warning: string } {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return { state: null, warning: '' };
    const state = decodeSave(raw);
    return { state, warning: state ? '' : 'This saved trip could not be restored. Start a fresh trip.' };
  } catch { return { state: null, warning: 'Browser storage is unavailable. You can play, but progress will not survive a reload.' }; }
}
export function saveRun(storage: Store, state: GameState): boolean {
  try { storage.setItem(SAVE_KEY, JSON.stringify(state)); return true; } catch { return false; }
}
export function loadBest(storage: Store): number {
  try {
    const raw = storage.getItem(BEST_KEY);
    if (!raw || !/^\d+$/.test(raw)) return 0;
    const n = Number(raw);
    return integer(n, MAX_SCORE) ? n : 0;
  } catch { return 0; }
}
export function recordBest(storage: Store, state: GameState): number {
  const previous = loadBest(storage);
  if (state.status !== 'won') return previous;
  const best = Math.max(previous, totalScore(state));
  try { storage.setItem(BEST_KEY, String(best)); } catch { /* A blocked store must not prevent the ending. */ }
  return best;
}
export function currentLevelName(state: GameState): string { return levelOf(state).name; }
