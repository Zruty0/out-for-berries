import { DATA_PREFIX } from './progress-epoch';
import { treeCornerPeek } from './geometry';
import { validHunger } from './hunger';
import {validFalconEnergy} from './falcon-energy';
import { actor, curled } from './thicket-effects';
import { validEffects } from './thicket-effects';
import { validEncounterState } from './encounter-storage';
import { interiorRock } from './rock-rules';
import { npcKind } from './predator-kind';
import { PREY_RETURN_DELAY } from './prey-return';
import { owlPassable } from './squirrel-predators';
import { FOOD_KINDS, VALUES, key, levelOf, levelsFor, passable, same, tallyScore, tileAt, totalScore, visibleAnimal, squareDistance, distractTargets, visibleTiles, squeezePeek } from './engine';
import type { GameState, Level, Point, Species, Star, Tally } from './types';
import { MAX_TRIP_LEVEL, validTrip } from './generated';
import { foodValue } from '../calibration/generator';
import { directScoreCeiling, scoreMultiplier } from './scoring';
import { completionStar, isVictory, starRank } from './awards';

export const SAVE_KEY = DATA_PREFIX+'run:v1';
export const BEST_KEY = DATA_PREFIX+'best:v1';
export const bestKey = (species: Species = 'mouse'): string => species === 'mouse' ? BEST_KEY : DATA_PREFIX+'best:' + species + ':v1';
export interface Store { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const integer = (v: unknown, max = 1_000_000_000): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max;
function point(v: unknown, level: Level): v is Point {
  return object(v) && integer(v.x, level.width - 1) && integer(v.y, level.height - 1) && passable(level, v as unknown as Point);
}
function flightPoint(v: unknown, level: Level): v is Point {
  return object(v) && integer(v.x,level.width-1) && integer(v.y,level.height-1) && (owlPassable(level,v as unknown as Point) || tileAt(level,v as unknown as Point)==='exit');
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

function validAmbush(animal:Record<string,unknown>,allowed:boolean,level:Level,turn:unknown):boolean {
  const a=animal.ambush,ready=animal.ambushReadyTurn;
  if(a===undefined&&ready===undefined)return true;
  if(!allowed||!integer(turn))return false;
  if(ready!==undefined&&(!integer(ready,turn+2)||a!==undefined))return false;
  return a===undefined || object(a)&&point(animal,level)&&tileAt(level,animal)==='grass'
    &&integer(a.start,turn)&&a.start>=1&&integer(a.end,turn+7)&&a.end>=turn
    &&a.end-a.start>=3&&a.end-a.start<=7&&typeof a.discovered==='boolean';
}

/** Treat localStorage as untrusted input, including old/incomplete game versions. */
export function decodeSave(raw: string): GameState | null {
  try {
    if (raw.length > 100_000) return null;
    const v: unknown = JSON.parse(raw);
    if (!object(v) || v.version !== 1 || !facing(v.facing) || (v.species !== undefined && v.species !== 'mouse' && v.species !== 'snake' && v.species !== 'squirrel' && v.species !== 'fox' && v.species !== 'owl' && v.species !== 'rabbit' && v.species !== 'raccoon' && v.species !== 'deer' && v.species !== 'bobcat' && v.species !== 'hedgehog' && v.species !== 'badger' && v.species !== 'moose' && v.species !== 'wolf' && v.species !== 'bear' && v.species !== 'falcon')) return null;
    if (v.trip !== undefined && !validTrip(v.trip)) return null;
    if (['squirrel','fox','owl'].includes(String(v.species)) && (!v.trip || v.trip.version < 3)) return null;
    if (v.species === 'rabbit' ? !v.trip || v.trip.version<6 || typeof v.boundRest!=='boolean' || v.hidden!==false || (v.turn===0&&v.boundRest) : v.boundRest!==undefined) return null;
    // Raccoon v9/v10 saves omitted climbed; absence still means grounded, without changing their maps.
    if (v.species === 'squirrel' ? typeof v.climbed !== 'boolean' || v.hidden !== false
      : v.species === 'raccoon' ? v.climbed !== undefined && typeof v.climbed !== 'boolean' : v.climbed !== undefined) return null;
    if(v.species==='raccoon'&&(!v.trip||v.trip.version<9||v.hidden!==false))return null;
    if(['deer','bobcat'].includes(String(v.species))&&(!v.trip||v.trip.version<10||v.hidden!==false))return null;
    if(['hedgehog','badger','moose'].includes(String(v.species))&&(!v.trip||v.trip.version<12||v.hidden!==false))return null;
    if(v.species==='deer' ? !integer(v.vaultRest,3)||(v.turn===0&&v.vaultRest!==0)||(Number(v.vaultRest)>0&&Number(v.turn)+Number(v.vaultRest)<4) : v.vaultRest!==undefined)return null;
    if(v.species==='falcon'){
      const f=v.flight;
      if(!v.trip||v.trip.version<17||v.hidden!==false||!object(f)||!integer(f.steps,2)||!integer(v.turn)||Number(f.steps)>0&&v.turn===0)return null;
      if(f.steps===0?f.heading!==null:!object(f.heading)||!Number.isInteger(f.heading.x)||!Number.isInteger(f.heading.y)||Math.max(Math.abs(Number(f.heading.x)),Math.abs(Number(f.heading.y)))!==1)return null;
      if(f.steps===2&&(Number(v.turn)<2||object(f.heading)&&f.heading.x!==0&&f.heading.y!==0))return null;
      if(v.turn===1&&object(f.heading)&&f.heading.x!==0&&f.heading.y!==0)return null;
    }else if(v.flight!==undefined)return null;
    const levels = levelsFor(v.species as Species | undefined, v.trip);
    if (!integer(v.levelIndex, levels.length - 1)) return null;
    const level = levels[v.levelIndex];
    if (v.species === 'snake') {
      if (!integer(v.stillTurns, 2) || !Array.isArray(v.prey)) return null;
    } else if ((v.stillTurns !== undefined && v.stillTurns !== 0) || (v.prey !== undefined && (!Array.isArray(v.prey) || (!['fox','owl','raccoon','bobcat','hedgehog','badger','moose','wolf','bear','falcon'].includes(String(v.species)) && v.prey.length !== 0)))) return null;
    if (['fox','owl','raccoon','bobcat','hedgehog','badger','moose','wolf','bear','falcon'].includes(String(v.species)) && !Array.isArray(v.prey)) return null;
    if (v.heard !== undefined && (v.species !== 'fox' || !Array.isArray(v.heard) || v.heard.length>(level.prey??[]).length || !v.heard.every(p=>point(p,level)) || v.status !== 'playing')) return null;
    if (v.prey !== undefined && (!Array.isArray(v.prey) || v.prey.length > (level.prey ?? []).length || !v.prey.every(p => object(p) && (p.kind==='owl'?flightPoint(p,level):point(p, level)) && facing(p.facing) && (level.prey ?? []).some(initial => initial.id === p.id && initial.kind === p.kind) && tileAt(level, p as unknown as Point) !== 'exit'))) return null;
    if (Array.isArray(v.prey) && !v.prey.every(p => {
      if(p.falconWatch!==undefined&&(v.species!=='falcon'||p.kind!=='owl'||!flightPoint(p.falconWatch,level)||!integer(v.turn)||v.turn===0))return false;
      if(!validAmbush(p,p.kind==='snake'&&['owl','fox','raccoon','bobcat','falcon'].includes(String(v.species)),level,v.turn))return false;
      if(p.kind==='deer' ? !integer(p.vaultRest,3)||(v.turn===0&&p.vaultRest!==0) : p.vaultRest!==undefined)return false;
      if(p.kind==='rabbit' ? typeof p.boundRest!=='boolean'||(v.turn===0&&p.boundRest) : p.boundRest!==undefined)return false;
      if (p.kind === 'squirrel') return (p.climbed === undefined || typeof p.climbed === 'boolean') && (!p.climbed || tileAt(level,p)==='tree') && p.roamTarget===undefined && p.roamRecent===undefined;
      if (p.climbed !== undefined) return false;
      if (p.kind !== 'mouse') return p.roamTarget === undefined && p.roamRecent === undefined;
      const ground = (q: unknown): boolean => point(q, level) && tileAt(level, q) !== 'exit';
      return (p.roamTarget === undefined || p.roamTarget === null || ground(p.roamTarget))
        && (p.roamRecent === undefined || (Array.isArray(p.roamRecent) && p.roamRecent.length <= 12 && p.roamRecent.every(ground)));
    })) return null;
    if (!['playing', 'caught', 'between', 'won', 'home-hungry'].includes(String(v.status))) return null;
    if (!(v.species === 'owl'||v.species==='falcon' ? flightPoint(v.mouse,level) : point(v.mouse, level)||v.species==='bobcat'&&object(v.mouse)&&integer(v.mouse.x,level.width-1)&&integer(v.mouse.y,level.height-1)&&interiorRock(level,v.mouse as unknown as Point)) || typeof v.hidden !== 'boolean' || !integer(v.turn) || !integer(v.retries) || !integer(v.levelScore, foodValue(level))) return null;
    if (!tally(v.tally, level) || tallyScore(v.tally,level) !== v.levelScore) return null;
    if (typeof v.message !== 'string' || v.message.length > 400) return null;
    if (!Array.isArray(v.food) || v.food.length > level.food.length || !v.food.every(f => object(f) && level.food.some(initial => initial.id === f.id && initial.kind === f.kind && (level.competitors ? point(f,level) : same(initial, f as unknown as Point))))) return null;
    if (!Array.isArray(v.beetles) || v.beetles.length > level.beetles.length || !v.beetles.every(b => object(b) && point(b, level) && facing(b.facing) && level.beetles.some(initial => initial.id === b.id) && tileAt(level, b as unknown as Point) !== 'exit')) return null;
    if (!Array.isArray(v.snakes) || (level.competitors ? v.snakes.length > level.snakes.length : v.snakes.length !== level.snakes.length) || !v.snakes.every(s => {
      if (!object(s) || !facing(s.facing)) return false;
      const initial = level.snakes.find(a => a.id === s.id);
      if(!validAmbush(s,npcKind(v as unknown as GameState,level,String(s.id))==='snake',level,v.turn))return false;
      const positioned = initial?.kind === 'owl' || initial?.kind === 'falcon' ? integer(s.x,level.width-1) && integer(s.y,level.height-1) && owlPassable(level,s as unknown as Point) : point(s,level);
      if (!positioned) return false;
      if (initial?.kind === 'falcon') {
        if (s.heading !== undefined && (!object(s.heading) || !Number.isInteger(s.heading.x) || !Number.isInteger(s.heading.y) || Math.max(Math.abs(Number(s.heading.x)),Math.abs(Number(s.heading.y)))!==1)) return false;
        if (s.flightSteps !== undefined && (!integer(s.flightSteps,2) || (Number(s.flightSteps)>0 && s.heading===undefined))) return false;
        if (s.flightSteps===2 && object(s.heading) && s.heading.x!==0 && s.heading.y!==0) return false;
        if (s.flyOn !== undefined && !integer(s.flyOn,2)) return false;
        if ((s.braked !== undefined && typeof s.braked !== 'boolean') || (s.reset !== undefined && typeof s.reset !== 'boolean')) return false;
      } else if (s.heading !== undefined || s.flightSteps !== undefined || s.flyOn !== undefined || s.braked !== undefined || s.reset !== undefined) return false;
      return !!initial && integer(s.patrolIndex, initial.patrol.length - 1) && integer(s.searchTurns, 4)
        && (s.lastSeen === null || (initial.kind === 'falcon' ? flightPoint(s.lastSeen,level) : point(s.lastSeen, level))) && (s.lastHeard === undefined || s.lastHeard === null || (npcKind(v as unknown as GameState,level,String(s.id))==='raccoon' && point(s.lastHeard, level))) && typeof s.alert === 'boolean' && tileAt(level, s as unknown as Point) !== 'exit';
    })) return null;
    if (!Array.isArray(v.seen) || v.seen.length > level.width * level.height || !v.seen.every(k => { if (typeof k !== 'string' || !/^\d+,\d+$/.test(k)) return false; const [x, y] = k.split(',').map(Number); return integer(x, level.width - 1) && integer(y, level.height - 1) && k === x + ',' + y; }) || new Set(v.seen).size !== v.seen.length) return null;
    if (!Array.isArray(v.completed) || v.completed.length > levels.length || !v.completed.every((r, i) => object(r) && r.levelId === levels[i].id && tally(r.food, levels[i]) && r.score === tallyScore(r.food,levels[i]) && integer(r.turns) && r.turns > 0)) return null;
    const state = v as unknown as GameState;
    if(state.npcTurn!==undefined&&(state.species!=='wolf'||!integer(state.npcTurn,state.turn)))return null;
    if(state.species==='wolf'&&(state.trip?.version??0)>=15&&(state.npcTurn===undefined||state.npcTurn<Math.ceil(state.turn/2)||state.npcTurn>state.turn-Math.floor(state.turn/6)))return null;
    if(!validHunger(state)||!validFalconEnergy(state,levels)||!validEffects(state)||!validEncounterState(state,level))return null;
    if(state.dazed){const target=actor(state,state.dazed.id,state.dazed.actor);if(!target||!visibleAnimal(state,target)||squareDistance(target,state.mouse)>3)return null;}
    if (state.preyReturns !== undefined && (!['owl','fox','raccoon','bobcat'].includes(state.species??'') || !Array.isArray(state.preyReturns)
      || state.preyReturns.length > (level.prey ?? []).length || !state.preyReturns.every(p => object(p)
        && integer(p.readyTurn,state.turn + PREY_RETURN_DELAY)
        && (level.prey ?? []).some(initial => initial.id === p.id && initial.kind === p.kind)))) return null;
    if (!unique([...(state.prey ?? []), ...(state.preyReturns ?? [])])) return null;
    if (!unique(state.food) || !unique(state.beetles) || !unique(state.snakes) || !unique(state.prey ?? [])) return null;
    if (new Set([...state.beetles, ...state.snakes, ...(state.prey ?? [])].map(key)).size !== state.beetles.length + state.snakes.length + (state.prey?.length ?? 0)) return null;
    if (!level.competitors && (state.food.filter(f => f.kind === 'berry').length + state.tally.berry !== level.food.filter(f => f.kind === 'berry').length
      || state.food.filter(f => f.kind === 'seed').length + state.tally.seed !== level.food.filter(f => f.kind === 'seed').length
      || state.beetles.length + state.tally.beetle !== level.beetles.length)) return null;
    if (FOOD_KINDS.some(kind => state.food.filter(f => f.kind === kind).length + (kind === 'beetle' ? state.beetles.length : (state.prey ?? []).filter(p => p.kind === kind).length) + (state.preyReturns ?? []).filter(p => p.kind === kind).length + (state.foodReturns??[]).filter(p=>p.kind===kind).length + (state.tally[kind] ?? 0) !== count(level, kind))) return null;
    if (['fox','owl','raccoon','bobcat','falcon'].includes(String(state.species)) && (state.prey??[]).some(p=>same(p,state.mouse))) return null;
    if (state.species === 'snake' && (state.stillTurns! > state.turn || (state.status === 'playing' && (state.prey ?? []).some(p => same(p, state.mouse))))) return null;
    const ended = state.status === 'between' || state.status === 'won' || state.status==='home-hungry';
    if (state.completed.length !== state.levelIndex + (ended ? 1 : 0)) return null;
    if (((state.status === 'won'||state.status==='home-hungry') && state.levelIndex !== levels.length - 1) || (state.status === 'between' && state.levelIndex === levels.length - 1)) return null;
    if (ended !== (tileAt(level, state.mouse) === 'exit') && !(state.status==='caught'&&state.deathCause==='starvation'&&tileAt(level,state.mouse)==='exit')) return null;
    if (ended && (state.completed.at(-1)!.score !== state.levelScore || JSON.stringify(state.completed.at(-1)!.food) !== JSON.stringify(state.tally) || state.completed.at(-1)!.turns !== state.turn)) return null;
    if (state.climbed && (tileAt(level,state.mouse) !== 'tree' || state.status !== 'playing')) return null;
    if (state.hidden && tileAt(level, state.mouse) !== 'grass') return null;
    if (state.status !== 'caught' && state.snakes.some(s => same(s, state.mouse))) return null;
    if(state.distractReadyTurn!==undefined||state.distracted!==undefined){
      const d=state.distracted;
      if(state.species!=='fox'||!integer(state.distractReadyTurn,state.turn+2)||state.distractReadyTurn!==state.turn+(d?2:1))return null;
      if(d&&(!object(d)||typeof d.id!=='string'||!['predator','prey','beetle','competitor'].includes(d.actor)||!distractTargets(state).some(p=>p.id===d.id&&p.actor===d.actor)))return null;
    }
    if(state.species==='hedgehog'&&state.message==='Curl up for three turns. Watch for badgers.')state.message='Curl up for six turns. Watch for badgers.';
    // Retired Listen markers must not survive the ability migration.
    delete state.heard;
    const newlyVisible=[...visibleTiles(state)].filter(k=>!state.seen.includes(k));
    // Repair only newly visible corner peeks/adjacent Snakes, never arbitrary missing fog.
    if(newlyVisible.some(k=>{
      const [x,y]=k.split(',').map(Number);
      const adjacentSnake=(state.species??'mouse')==='mouse'&&state.snakes.some(p=>npcKind(state,level,p.id)==='snake'&&key(p)===k&&Math.max(Math.abs(p.x-state.mouse.x),Math.abs(p.y-state.mouse.y))<=1);
      const treePeek=treeCornerPeek(level,state.mouse,{x,y})&&((state.trip?.version??0)<=13||!treeCornerPeek(level,state.mouse,{x,y},false));
      return !squeezePeek(state,{x,y})&&!adjacentSnake&&!treePeek;
    }))return null;
    if(newlyVisible.length)state.seen=[...state.seen,...newlyVisible].sort();
    // Preserve an old Fox trip while removing its obsolete Hide state, without spending a turn.
    if (state.species === 'fox' && state.hidden) {
      if (state.trip!.version >= 4) return null;
      return structuredClone({ ...state, hidden: false, message: 'A feint, then a step. Distract one visible animal.' });
    }
    // A validated v12/v13 pending Daze retains its pre-effect commitments but loses the obsolete pickup gate.
    if(state.dazed&&curled(state.dazed.before,state.turn))delete actor(state,state.dazed.id,state.dazed.actor)!.captureAfter;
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
export const difficultyBestKey = (species: Species, difficulty?: number, version = 1): string => difficulty === undefined ? bestKey(species) : DATA_PREFIX+'best:' + species + ':d' + difficulty + (version >= 2 ? ':v3' : ':v2');
export function loadBest(storage: Store, species: Species = 'mouse', difficulty?: number, version = 1): number {
  try {
    const raw = storage.getItem(difficultyBestKey(species, difficulty, version));
    if (!raw || !/^\d+$/.test(raw)) return 0;
    const n = Number(raw);
    return difficulty === undefined ? integer(n, MAX_SCORE) ? n : 0
      : integer(n, Math.round(version >= 2 ? Math.max(directScoreCeiling(species, difficulty,6),directScoreCeiling(species, difficulty),directScoreCeiling(species,difficulty,14),directScoreCeiling(species,difficulty,15),directScoreCeiling(species,difficulty,16)) : 480 * scoreMultiplier(difficulty))) ? n : 0;
  } catch { return 0; }
}
export function recordBest(storage: Store, state: GameState): number {
  const previous = loadBest(storage, state.species, state.trip?.difficulty, state.trip?.version);
  if (!isVictory(state)) return previous;
  const best = Math.max(previous, totalScore(state));
  const species = state.species ?? 'mouse', star = completionStar(state);
  rememberCompletion(storage,species,state.trip?.difficulty??1);
  if (star) {
    rememberStar(storage, species, state.trip?.difficulty, star);
    // Classic authored homecomings also count as completing the first selectable level.
    if (!state.trip) rememberStar(storage, species, 1, star);
  }
  try { storage.setItem(difficultyBestKey(species, state.trip?.difficulty, state.trip?.version), String(best)); }
  catch { /* A blocked store must not prevent the ending. */ }
  return best;
}
// Earned completion awards remain valid across score-curve revisions.
const starKey = (species: Species, difficulty?: number): string => (difficulty === undefined ? bestKey(species)
  : DATA_PREFIX+'best:' + species + ':d' + difficulty + ':v1') + ':star';
const sessionStars = new WeakMap<Store, Map<string, Star>>();
export function loadStar(storage: Store, species: Species, difficulty?: number): Star | null {
  const key = starKey(species, difficulty), memory = sessionStars.get(storage)?.get(key) ?? null;
  const classic = difficulty === 1 ? loadStar(storage, species) : null;
  const cached = starRank(classic) > starRank(memory) ? classic : memory;
  try {
    const s = storage.getItem(key), saved = s === 'bronze' || s === 'silver' || s === 'gold' ? s : null;
    return starRank(cached) > starRank(saved) ? cached : saved;
  } catch { return cached; }
}
function rememberStar(storage: Store, species: Species, difficulty: number | undefined, star: Star): void {
  const previous = loadStar(storage, species, difficulty), best = starRank(previous) > starRank(star) ? previous! : star;
  let memory = sessionStars.get(storage);
  if (!memory) { memory = new Map(); sessionStars.set(storage, memory); }
  memory.set(starKey(species, difficulty), best);
  try { storage.setItem(starKey(species, difficulty), best); } catch { /* Keep this session's completion even without storage. */ }
}
const completions=new WeakMap<Store,Set<string>>();
const completionKey=(species:Species,level:number)=>DATA_PREFIX+'complete:'+species+':'+level;
function rememberCompletion(storage:Store,species:Species,level:number):void {
  const key=completionKey(species,level);let memory=completions.get(storage);
  if(!memory){memory=new Set();completions.set(storage,memory);}memory.add(key);
  try{storage.setItem(key,'yes');}catch{/* Session completion still advances. */}
}
function completedLevel(storage:Store,species:Species,level:number):boolean {
  const key=completionKey(species,level);if(completions.get(storage)?.has(key))return true;
  try{return storage.getItem(key)==='yes';}catch{return false;}
}
export function highestCompletedLevel(storage: Store, species: Species): number {
  for (let level = MAX_TRIP_LEVEL; level >= 1; level--) if (loadStar(storage, species, level)||completedLevel(storage,species,level)) return level;
  return loadStar(storage, species) ? 1 : 0;
}
export function unlockedLevel(storage: Store, species: Species): number {
  return Math.min(MAX_TRIP_LEVEL, highestCompletedLevel(storage, species) + 1);
}
export function currentLevelName(state: GameState): string { return levelOf(state).name; }
