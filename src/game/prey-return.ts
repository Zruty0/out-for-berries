import { queueFoodReturn } from './food-return';
import { key, neighbors, passable, squareDistance, tileAt } from './geometry';
import type { GameState, Level, Point } from './types';

export const PREY_RETURN_DELAY = 3;
/** NPC meals are temporary absences, never player pickups or extra food inventory. */
export function queuePreyReturn(state: GameState, id: string): boolean {
  if(state.competitors!==undefined)return queueFoodReturn(state,id);
  const prey = state.prey?.find(p => p.id === id);
  if (!prey || !['owl','fox','raccoon','bobcat'].includes(state.species??'')) return false;
  state.prey = state.prey!.filter(p => p.id !== id);
  (state.preyReturns ??= []).push({ id: prey.id, kind: prey.kind, readyTurn: state.turn + PREY_RETURN_DELAY });
  return true;
}
/** Called after committed movement. Wait longer if no safe, unseen ground cell is free. */
export function returnPrey(state: GameState, level: Level, visible: ReadonlySet<string>): void {
  if (state.status !== 'playing' || !state.preyReturns?.some(p => p.readyTurn <= state.turn)) return;
  const occupied = new Set([state.mouse, ...state.food, ...state.beetles, ...state.snakes, ...(state.prey ?? [])].map(key));
  const reachable = new Set([key(level.start)]), queue: Point[] = [level.start], sites: Point[] = [];
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    if (!visible.has(key(p)) && !occupied.has(key(p)) && [...state.snakes,...(state.prey??[]).filter(s=>s.kind==='snake')].every(s => squareDistance(s,p) > 3)) sites.push(p);
    for (const q of neighbors(p)) if (passable(level,q) && tileAt(level,q) !== 'exit' && !reachable.has(key(q))) {
      reachable.add(key(q)); queue.push(q);
    }
  }
  const waiting: NonNullable<GameState['preyReturns']> = [];
  for (const item of state.preyReturns) {
    if (item.readyTurn > state.turn || !sites.length) { waiting.push(item); continue; }
    const index = (level.prey ?? []).findIndex(p => p.id === item.id);
    const at = ((index + 1) * 97 + state.turn * 31) % sites.length;
    const p = sites.splice(at,1)[0];
    (state.prey ??= []).push({ id:item.id, kind:item.kind, ...p, facing:'left', ...(item.kind==='squirrel'?{climbed:false}:item.kind==='rabbit'?{boundRest:false}:{}) });
  }
  if (waiting.length) state.preyReturns = waiting; else delete state.preyReturns;
}
