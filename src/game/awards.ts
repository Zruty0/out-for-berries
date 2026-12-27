import { levelsFor, totalScore } from './engine';
import { VALUES, FOOD_KINDS } from './food';
import { scoreMultiplier } from './generated';
import type { GameState, Star } from './types';

export function maximumScore(state: GameState): number {
  return levelsFor(state.species, state.trip).reduce((n, level) => n + level.food.reduce((sum, f) => sum + VALUES[f.kind], 0)
    + level.beetles.length * VALUES.beetle + (level.prey ?? []).reduce((sum, p) => sum + VALUES[p.kind], 0), 0)
    * scoreMultiplier(state.trip?.difficulty);
}
export function completionStar(state: GameState): Star | null {
  if (state.status !== 'won') return null;
  const score = totalScore(state), maximum = maximumScore(state);
  return maximum > 0 && score >= maximum * .9 ? 'gold' : maximum > 0 && score >= maximum * .5 ? 'silver' : 'bronze';
}
export const starRank = (star: Star | null): number => star === 'gold' ? 3 : star === 'silver' ? 2 : star === 'bronze' ? 1 : 0;
export const formatScore = (value: number): string => value.toLocaleString('en-US', { maximumFractionDigits: 2 });
export const rawCollected = (state: GameState): number => state.completed.reduce((n, receipt) =>
  n + FOOD_KINDS.reduce((sum, kind) => sum + (receipt.food[kind] ?? 0) * VALUES[kind], 0), 0);
