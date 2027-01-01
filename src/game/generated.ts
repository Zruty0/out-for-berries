import { generateBearTrip } from './bear-generator';
import { generateFalconTrip } from './falcon-generator';
import { generateBuffetTrip } from './buffet-generator';
import { generateFollowupTrip } from './followup-generator';
import { generatePlaytestTrip } from './playtest-generator';
import { generateApexTrip } from './apex-generator';
import { hungrySpecies } from './hunger';
import { generateThicketTrip, thicketSpecies } from './thicket-generator';
import { generateEncounterTrip } from './encounter-generator';
import { generateRocklandTrip } from './rockland-generator';
import { generateForagerTrip } from './raccoon-generator';
import { generateWildlifeTrip } from './wildlife-generator';
import { generateForageTrip } from './rabbit-forage';
import { generateMeadowTrip } from './rabbit-generator';
import { generateSqueezeWoodlandTrip } from './squeeze-generator';
import { generateCurrentWoodlandTrip } from './woodland-population';
import { generateMap } from '../calibration/generator';
import { generateWoodlandTrip } from './woodland-generator';
import { generateDirectTrip } from '../calibration/direct-generator';

// The frozen direct generator supports map difficulties through 100: a trip needs N, N+1, N+2.
export const MAX_TRIP_LEVEL = 98;
export const CURRENT_TRIP_VERSION = 19;
import type { GeneratedTrip, Level, Species } from './types';

export function validTrip(value: unknown): value is GeneratedTrip {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as GeneratedTrip;
  return (v.version === 1 || v.version === 2 || v.version === 3 || v.version === 4 || v.version === 5 || v.version === 6 || v.version === 7 || v.version === 8 || v.version === 9 || v.version === 10 || v.version === 11 || v.version === 12 || v.version === 13 || v.version === 14 || v.version === 15 || v.version === 16 || v.version === 17 || v.version === 18 || v.version === 19) && Number.isInteger(v.difficulty) && v.difficulty >= 1 && v.difficulty <= (v.version === 1 ? 5 : MAX_TRIP_LEVEL)
    && Array.isArray(v.seeds) && v.seeds.length === 3 && new Set(v.seeds).size === 3
    && v.seeds.every(s => Number.isInteger(s) && s >= 0 && s <= 0xffffffff);
}
const cache = new Map<string, readonly Level[]>();
export function generatedLevels(species: Species, trip: GeneratedTrip): readonly Level[] {
  if (!validTrip(trip) || (species==='falcon'&&trip.version<17) || (hungrySpecies(species)&&trip.version<13) || (thicketSpecies(species)&&trip.version<12) || (['deer','bobcat'].includes(species)&&trip.version<10) || (species==='raccoon' && trip.version<9) || (species==='rabbit' && trip.version<6) || (['squirrel','fox','owl'].includes(species) && trip.version < 3)) throw Error('Invalid generated trip');
  const id = species + ':' + trip.version + ':' + trip.difficulty + ':' + trip.seeds.join(',');
  let levels = cache.get(id);
  if (!levels) {
    levels = trip.version === 19 || trip.version === 18 ? generateBearTrip(species,trip.difficulty,trip.seeds).map(m=>m.level)
      : trip.version === 17 ? generateFalconTrip(species,trip.difficulty,trip.seeds).map(m=>m.level)
      : trip.version === 16 ? generateBuffetTrip(species,trip.difficulty,trip.seeds).map(m=>m.level)
      : trip.version === 15 ? generateFollowupTrip(species,trip.difficulty,trip.seeds).map(m=>m.level)
      : trip.version === 14 ? generatePlaytestTrip(species,trip.difficulty,trip.seeds).map(m=>m.level)
      : trip.version === 13 ? generateApexTrip(species,trip.difficulty,trip.seeds).map(m=>m.level)
      : trip.version === 12 ? generateThicketTrip(species,trip.difficulty,trip.seeds).map(m=>m.level)
      : trip.version === 11 ? generateEncounterTrip(species,trip.difficulty,trip.seeds).map(m=>m.level)
      : trip.version === 10 ? generateRocklandTrip(species,trip.difficulty,trip.seeds).map(m=>m.level)
      : trip.version === 9 ? generateForagerTrip(species, trip.difficulty, trip.seeds).map(m=>m.level)
      : trip.version === 8 ? generateWildlifeTrip(species, trip.difficulty, trip.seeds).map(m => m.level)
      : trip.version === 7 ? generateForageTrip(species, trip.difficulty, trip.seeds).map(m => m.level)
      : trip.version === 6 ? generateMeadowTrip(species, trip.difficulty, trip.seeds).map(m => m.level)
      : trip.version === 5 ? generateSqueezeWoodlandTrip(species, trip.difficulty, trip.seeds).map(m => m.level)
      : trip.version === 4 ? generateCurrentWoodlandTrip(species, trip.difficulty, trip.seeds).map(m => m.level)
      : trip.version === 3 ? generateWoodlandTrip(species, trip.difficulty, trip.seeds).map(m => m.level)
      : trip.version === 2 ? generateDirectTrip(species, trip.difficulty, trip.seeds).map(m => m.level)
      : trip.seeds.map((seed, i) => ({ ...generateMap(species, trip.difficulty, seed).level,
        name: 'Woodland trail ' + (i + 1), subtitle: 'Difficulty ' + trip.difficulty }));
    if (cache.size >= 20) cache.delete(cache.keys().next().value!);
    cache.set(id, levels);
  }
  return levels;
}
