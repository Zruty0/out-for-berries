import { levelsFor } from './engine';
import { foodPoints, VALUES, FOOD_KINDS } from './food';
import { mapMultiplier, settlement } from './scoring';
import type { GameState, Star } from './types';

export function maximumScore(state: GameState): number {
  const values = levelsFor(state.species, state.trip).map(level => level.food.reduce((sum, f) => sum + foodPoints(f.kind,level), 0)
    + level.beetles.length * VALUES.beetle + (level.prey ?? []).reduce((sum, p) => sum + foodPoints(p.kind,level), 0));
  return state.trip && state.trip.version >= 2 ? values.reduce((sum, value, i) => sum + value * mapMultiplier(state.trip, i), 0)
    : values.reduce((sum, value) => sum + value, 0) * mapMultiplier(state.trip, 0);
}
export function completionStar(state: GameState): Star | null {
  if (state.status !== 'won') return null;
  const score = settlement(state).exact, maximum = maximumScore(state);
  // Grade before display rounding; tolerate floating-point noise at exact inclusive boundaries.
  return maximum > 0 && score + 1e-9 >= maximum * .9 ? 'gold' : maximum > 0 && score + 1e-9 >= maximum * .5 ? 'silver' : 'bronze';
}
export const starRank = (star: Star | null): number => star === 'gold' ? 3 : star === 'silver' ? 2 : star === 'bronze' ? 1 : 0;
export const starGlyphs = (star: Star | null): string => star ? '★'.repeat(starRank(star)) : '☆';
export const starLabel = (star: Star): string => starRank(star) + ' ' + star + (star === 'bronze' ? ' star' : ' stars');
export const formatScore = (value: number): string => (Math.round(value) || 0).toLocaleString('en-US');
export const formatMultiplier = (value: number): string => value.toLocaleString('en-US', { style: 'percent', maximumFractionDigits: 2 });
export const rawCollected = (state: GameState): number => state.completed.reduce((n, receipt, i) =>
  n + FOOD_KINDS.reduce((sum, kind) => sum + (receipt.food[kind] ?? 0) * foodPoints(kind,levelsFor(state.species,state.trip)[i]), 0), 0);
