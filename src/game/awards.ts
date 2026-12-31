import { hungerLabel } from './hunger';
import { levelsFor } from './engine';
import { foodPoints, VALUES, FOOD_KINDS } from './food';
import { mapMultiplier, settlement } from './scoring';
import type { GameState, Star, Level } from './types';

export function maximumScore(state: GameState, levels:readonly Level[]=levelsFor(state.species,state.trip)): number {
  const values = levels.map(level => level.food.reduce((sum, f) => sum + foodPoints(f.kind,level), 0)
    + level.beetles.length * VALUES.beetle + (level.prey ?? []).reduce((sum, p) => sum + foodPoints(p.kind,level), 0));
  return state.trip && state.trip.version >= 2 ? values.reduce((sum, value, i) => sum + value * mapMultiplier(state.trip, i), 0)
    : values.reduce((sum, value) => sum + value, 0) * mapMultiplier(state.trip, 0);
}
export function completionStar(state: GameState, levels?:readonly Level[]): Star | null {
  if (state.status !== 'won') return null;
  const score = settlement(state).grossExact, maximum = maximumScore(state,levels);
  // Grade before display rounding; tolerate floating-point noise at exact inclusive boundaries.
  const grade=maximum > 0 && score + 1e-9 >= maximum * .9 ? 'gold' : maximum > 0 && score + 1e-9 >= maximum * .5 ? 'silver' : 'bronze';
  return state.species==='wolf'&&hungerLabel(state)==='Hungry'?(grade==='gold'?'silver':grade==='silver'?'bronze':null):grade;
}
export const isVictory=(state:GameState):boolean=>state.status==='won'&&completionStar(state)!==null;
export const starRank = (star: Star | null): number => star === 'gold' ? 3 : star === 'silver' ? 2 : star === 'bronze' ? 1 : 0;
export const starGlyphs = (star: Star | null): string => star ? '★'.repeat(starRank(star)) : '☆';
export const starLabel = (star: Star): string => starRank(star) + ' ' + star + (star === 'bronze' ? ' star' : ' stars');
export const formatScore = (value: number): string => (Math.round(value) || 0).toLocaleString('en-US');
export const formatMultiplier = (value: number): string => value.toLocaleString('en-US', { style: 'percent', maximumFractionDigits: 2 });
export const rawCollected = (state: GameState): number => state.completed.reduce((n, receipt, i) =>
  n + FOOD_KINDS.reduce((sum, kind) => sum + (receipt.food[kind] ?? 0) * foodPoints(kind,levelsFor(state.species,state.trip)[i]), 0), 0);
