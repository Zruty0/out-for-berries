import { FOOD_KINDS, VALUES, key, levelOf, levelsFor, passable, same, tallyScore, tileAt, totalScore, visibleTiles } from './engine';
import type { GameState, Level, Point, Species, Star, Tally } from './types';
import { validTrip } from './generated';
import { scoreMultiplier } from './scoring';
import { completionStar, starRank } from './awards';

export const SAVE_KEY = 'out-for-berries:run:v1';
export const BEST_KEY = 'out-for-berries:best:v1';
export const bestKey = (species: Species = 'mouse'): string => species === 'snake' ? 'out-for-berries:best:snake:v1' : BEST_KEY;
export interface Store { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const integer = (v: unknown, max = 1_000_000_000): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max;
function point(v: unknown, level: Level): v is Point {
  return object(v) && integer(v.x, level.width - 1) && integer(v.y, level.height - 1) && passable(level, v as unknown as Point);
}
function count(level: Level, kind: typeof FOOD_KINDS[number]): number {
  return level.food.filter(f => f.kind === kind).length + (kind === 'beetle' ? level.beetles.length : (level.prey ?? []).filter(p => p.kind === kind).length);
}
function tally(v: unknown, level: Level): v is Tally {
  return object(v) && ['berry', 'seed', 'beetle'].every(k => k in v)
    && FOOD_KINDS.every(kind => integer(v[kind] === undefined ? 0 : v[kind], count(level, kind)));
}
const facing = (v: unknown): boolean => v === undefined || v === 'left' || v === 'right';
const unique = (a: { id: string }[]): boolean => new Set(a.map(v => v.id)).size === a.length;
export const MAX_SCORE = Math.max(...(['mouse', 'snake'] as const).map(species => levelsFor(species).reduce((sum, level) => sum + FOOD_KINDS.reduce((n, kind) => n + count(level, kind) * VALUES[kind], 0), 0)));

/** Treat localStorage as untrusted input, including old/incomplete game versions. */
export function decodeSave(raw: string): GameState | null {
  try {
    if (raw.length > 100_000) return null;
    const v: unknown = JSON.parse(raw);
    if (!object(v) || v.version !== 1 || !facing(v.facing) || (v.species !== undefined && v.species !== 'mouse' && v.species !== 'snake')) return null;
    if (v.trip !== undefined && !validTrip(v.trip)) return null;
    const levels = levelsFor(v.species as Species | undefined, v.trip);
    if (!integer(v.levelIndex, levels.length - 1)) return null;
    const level = levels[v.levelIndex];
    if (v.species === 'snake') {
      if (!integer(v.stillTurns, 2) || !Array.isArray(v.prey)) return null;
    } else if ((v.stillTurns !== undefined && v.stillTurns !== 0) || (v.prey !== undefined && (!Array.isArray(v.prey) || v.prey.length !== 0))) return null;
    if (v.prey !== undefined && (!Array.isArray(v.prey) || v.prey.length > (level.prey ?? []).length || !v.prey.every(p => object(p) && point(p, level) && facing(p.facing) && (level.prey ?? []).some(initial => initial.id === p.id && initial.kind === p.kind) && tileAt(level, p as unknown as Point) !== 'exit'))) return null;
    if (Array.isArray(v.prey) && !v.prey.every(p => {
      if (p.kind !== 'mouse') return p.roamTarget === undefined && p.roamRecent === undefined;
      const ground = (q: unknown): boolean => point(q, level) && tileAt(level, q) !== 'exit';
      return (p.roamTarget === undefined || p.roamTarget === null || ground(p.roamTarget))
        && (p.roamRecent === undefined || (Array.isArray(p.roamRecent) && p.roamRecent.length <= 12 && p.roamRecent.every(ground)));
    })) return null;
    if (!['playing', 'caught', 'between', 'won'].includes(String(v.status))) return null;
    if (!point(v.mouse, level) || typeof v.hidden !== 'boolean' || !integer(v.turn) || !integer(v.retries) || !integer(v.levelScore, MAX_SCORE)) return null;
    if (!tally(v.tally, level) || tallyScore(v.tally) !== v.levelScore) return null;
    if (typeof v.message !== 'string' || v.message.length > 400) return null;
    if (!Array.isArray(v.food) || v.food.length > level.food.length || !v.food.every(f => object(f) && level.food.some(initial => initial.id === f.id && initial.kind === f.kind && same(initial, f as unknown as Point)))) return null;
    if (!Array.isArray(v.beetles) || v.beetles.length > level.beetles.length || !v.beetles.every(b => object(b) && point(b, level) && facing(b.facing) && level.beetles.some(initial => initial.id === b.id) && tileAt(level, b as unknown as Point) !== 'exit')) return null;
    if (!Array.isArray(v.snakes) || v.snakes.length !== level.snakes.length || !v.snakes.every(s => {
      if (!object(s) || !point(s, level) || !facing(s.facing)) return false;
      const initial = level.snakes.find(a => a.id === s.id);
      return !!initial && integer(s.patrolIndex, initial.patrol.length - 1) && integer(s.searchTurns, 4)
        && (s.lastSeen === null || point(s.lastSeen, level)) && (s.lastHeard === undefined || s.lastHeard === null || (v.species === 'snake' && point(s.lastHeard, level))) && typeof s.alert === 'boolean' && tileAt(level, s as unknown as Point) !== 'exit';
    })) return null;
    if (!Array.isArray(v.seen) || v.seen.length > level.width * level.height || !v.seen.every(k => { if (typeof k !== 'string' || !/^\d+,\d+$/.test(k)) return false; const [x, y] = k.split(',').map(Number); return integer(x, level.width - 1) && integer(y, level.height - 1) && k === x + ',' + y; }) || new Set(v.seen).size !== v.seen.length) return null;
    if (!Array.isArray(v.completed) || v.completed.length > levels.length || !v.completed.every((r, i) => object(r) && r.levelId === levels[i].id && tally(r.food, levels[i]) && r.score === tallyScore(r.food) && integer(r.turns) && r.turns > 0)) return null;
    const state = v as unknown as GameState;
    if (!unique(state.food) || !unique(state.beetles) || !unique(state.snakes) || !unique(state.prey ?? [])) return null;
    if (new Set([...state.beetles, ...state.snakes, ...(state.prey ?? [])].map(key)).size !== state.beetles.length + state.snakes.length + (state.prey?.length ?? 0)) return null;
    if (state.food.filter(f => f.kind === 'berry').length + state.tally.berry !== level.food.filter(f => f.kind === 'berry').length
      || state.food.filter(f => f.kind === 'seed').length + state.tally.seed !== level.food.filter(f => f.kind === 'seed').length
      || state.beetles.length + state.tally.beetle !== level.beetles.length) return null;
    if (FOOD_KINDS.some(kind => state.food.filter(f => f.kind === kind).length + (kind === 'beetle' ? state.beetles.length : (state.prey ?? []).filter(p => p.kind === kind).length) + (state.tally[kind] ?? 0) !== count(level, kind))) return null;
    if (state.species === 'snake' && (state.stillTurns! > state.turn || (state.status === 'playing' && (state.prey ?? []).some(p => same(p, state.mouse))))) return null;
    const ended = state.status === 'between' || state.status === 'won';
    if (state.completed.length !== state.levelIndex + (ended ? 1 : 0)) return null;
    if ((state.status === 'won' && state.levelIndex !== levels.length - 1) || (state.status === 'between' && state.levelIndex === levels.length - 1)) return null;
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
// Keep obsolete steep-curve records untouched; they cannot be converted without their death counts.
export const difficultyBestKey = (species: Species, difficulty?: number): string => difficulty === undefined ? bestKey(species) : 'out-for-berries:best:' + species + ':d' + difficulty + ':v2';
export function loadBest(storage: Store, species: Species = 'mouse', difficulty?: number): number {
  try {
    const raw = storage.getItem(difficultyBestKey(species, difficulty));
    if (!raw || !/^\d+$/.test(raw)) return 0;
    const n = Number(raw);
    return difficulty === undefined ? integer(n, MAX_SCORE) ? n : 0
      : integer(n, Math.round(480 * scoreMultiplier(difficulty))) ? n : 0;
  } catch { return 0; }
}
export function recordBest(storage: Store, state: GameState): number {
  const previous = loadBest(storage, state.species, state.trip?.difficulty);
  if (state.status !== 'won') return previous;
  const best = Math.max(previous, totalScore(state));
  try {
    storage.setItem(difficultyBestKey(state.species ?? 'mouse', state.trip?.difficulty), String(best));
    const star = completionStar(state), old = loadStar(storage, state.species ?? 'mouse', state.trip?.difficulty);
    if (star && starRank(star) > starRank(old)) storage.setItem(starKey(state.species ?? 'mouse', state.trip?.difficulty), star);
  } catch { /* A blocked store must not prevent the ending. */ }
  return best;
}
// Earned completion awards remain valid across score-curve revisions.
const starKey = (species: Species, difficulty?: number): string => (difficulty === undefined ? bestKey(species)
  : 'out-for-berries:best:' + species + ':d' + difficulty + ':v1') + ':star';
export function loadStar(storage: Store, species: Species, difficulty?: number): Star | null {
  try { const s = storage.getItem(starKey(species, difficulty)); return s === 'bronze' || s === 'silver' || s === 'gold' ? s : null; } catch { return null; }
}
export function currentLevelName(state: GameState): string { return levelOf(state).name; }
