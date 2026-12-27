import { generateMap } from '../calibration/generator';
import type { GeneratedTrip, Level, Species } from './types';

export function validTrip(value: unknown): value is GeneratedTrip {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as GeneratedTrip;
  return v.version === 1 && Number.isInteger(v.difficulty) && v.difficulty >= 1 && v.difficulty <= 5
    && Array.isArray(v.seeds) && v.seeds.length === 3 && new Set(v.seeds).size === 3
    && v.seeds.every(s => Number.isInteger(s) && s >= 0 && s <= 0xffffffff);
}
const cache = new Map<string, readonly Level[]>();
export function generatedLevels(species: Species, trip: GeneratedTrip): readonly Level[] {
  if (!validTrip(trip)) throw Error('Invalid generated trip');
  const id = species + ':' + trip.version + ':' + trip.difficulty + ':' + trip.seeds.join(',');
  let levels = cache.get(id);
  if (!levels) {
    levels = trip.seeds.map((seed, i) => ({ ...generateMap(species, trip.difficulty, seed).level,
      name: 'Woodland trail ' + (i + 1), subtitle: 'Difficulty ' + trip.difficulty }));
    if (cache.size >= 20) cache.delete(cache.keys().next().value!);
    cache.set(id, levels);
  }
  return levels;
}
export const scoreMultiplier = (difficulty = 1): number => 1.75 ** (difficulty - 1);
