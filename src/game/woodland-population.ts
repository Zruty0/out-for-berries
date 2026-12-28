import { generateWoodlandTrip } from './woodland-generator';
import type { DirectMap } from '../calibration/direct-generator';
import type { Species } from './types';

export const POPULATION_VERSION = 'woodland-roster-v2';
/** Counts are per map difficulty, not per three-map trip or predator species. */
export function predatorCount(species: Species, difficulty: number): number {
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 100) throw Error('Invalid woodland difficulty');
  return species === 'mouse' || species === 'squirrel' || species === 'rabbit'
    ? 1 + Math.floor((difficulty - 1) / 3)
    : Math.floor((difficulty + 1) / 3);
}
/** Trip v4 changes population only; never reinterpret saved v3 maps. */
export function generateCurrentWoodlandTrip(species: Species, start: number, seeds: readonly number[]): DirectMap[] {
  return generateWoodlandTrip(species, start, seeds).map(map => {
    const count = predatorCount(species, map.difficulty);
    map.level.id = map.level.id.replace('woodland-v3-', 'woodland-v4-');
    map.level.snakes = map.level.snakes.slice(0, count);
    map.profile = { ...map.profile, predators: count };
    return map;
  });
}
