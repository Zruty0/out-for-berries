import type { FoodKind, GameState, GeneratedTrip, Species } from './types';
import { rabbitInventory, rabbitProfile } from './rabbit-generator';
import { woodlandInventory, woodlandProfile } from './woodland-generator';
import { FOOD_KINDS, VALUES } from './food';

export const SCORE_RATE = 1.025;
export const scoreMultiplier = (difficulty = 1): number => SCORE_RATE ** (difficulty - 1);

export const mapMultiplier = (trip: GeneratedTrip | undefined, index: number): number =>
  scoreMultiplier(trip ? trip.difficulty + (trip.version >= 2 ? index : 0) : 1);

/** Seed-independent ceiling for validating new level records, without constructing maps. */
export function directScoreCeiling(species: Species, level: number): number {
  return [0, 1, 2].reduce((sum, i) => {
    const p = species==='rabbit' ? rabbitProfile(level+i) : woodlandProfile(species, level + i);
    const inventory:Partial<Record<FoodKind,number>> = species==='rabbit' ? rabbitInventory(p.width,p.height) : woodlandInventory(species,p.width,p.height);
    return sum + FOOD_KINDS.reduce((n, kind) => n + (inventory[kind] ?? 0) * VALUES[kind], 0) * scoreMultiplier(level + i);
  }, 0);
}

/** Round once at homecoming. Failed-attempt penalties are never multiplied. */
export function settlement(state: GameState) {
  const raw = state.completed.reduce((sum, receipt) => sum + receipt.score, 0)
    + (state.status === 'playing' || (!state.trip && state.status === 'caught') ? state.levelScore : 0);
  const multiplier = scoreMultiplier(state.trip?.difficulty);
  const penalties = state.trip ? 10 * (state.retries + (state.status === 'caught' ? 1 : 0)) : 0;
  const weighted = state.trip && state.trip.version >= 2
    ? state.completed.reduce((sum, receipt, i) => sum + receipt.score * mapMultiplier(state.trip, i), 0)
      + (state.status === 'playing' ? state.levelScore * mapMultiplier(state.trip, state.levelIndex) : 0)
    : raw * multiplier;
  const exact = weighted - penalties;
  return { raw, multiplier, penalties, exact, score: Math.round(exact) || 0 };
}
