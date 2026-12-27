import type { GameState } from './types';

export const SCORE_RATE = 1.025;
export const scoreMultiplier = (difficulty = 1): number => SCORE_RATE ** (difficulty - 1);

/** Round once at homecoming. Failed-attempt penalties are never multiplied. */
export function settlement(state: GameState) {
  const raw = state.completed.reduce((sum, receipt) => sum + receipt.score, 0)
    + (state.status === 'playing' || (!state.trip && state.status === 'caught') ? state.levelScore : 0);
  const multiplier = scoreMultiplier(state.trip?.difficulty);
  const penalties = state.trip ? 10 * (state.retries + (state.status === 'caught' ? 1 : 0)) : 0;
  const exact = raw * multiplier - penalties;
  return { raw, multiplier, penalties, exact, score: Math.round(exact) || 0 };
}
