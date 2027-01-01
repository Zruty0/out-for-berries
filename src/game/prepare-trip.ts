import { generateBearTrip } from './bear-generator';
import { certifyFalcon } from './falcon-certificate';
import { certifyApex } from './apex-certificate';
import { hungrySpecies } from './hunger';
import { certifyTrip } from '../calibration/direct-viability';
import { MAX_TRIP_LEVEL, CURRENT_TRIP_VERSION } from './generated';
import type { GeneratedTrip, Species } from './types';

export interface DirectRequest { species: Species; difficulty: number; baseSeed: number; exclude: number[]; pinnedSeeds?:number[] }
export type DirectReply = { type: 'ready'; seeds: number[]; profile?:number } | { type: 'error'; message: string };
const uint = (n: number) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;

/** Bounded structural/escape checks only. No bot difficulty screening or full-clear claim. */
export function prepareTrip(request: DirectRequest): GeneratedTrip {
  if (!request || !['mouse', 'snake', 'squirrel', 'fox', 'owl', 'rabbit', 'raccoon', 'deer', 'bobcat', 'hedgehog', 'badger', 'moose', 'wolf', 'bear', 'falcon'].includes(request.species) || !Number.isInteger(request.difficulty)
    || request.difficulty < 1 || request.difficulty > MAX_TRIP_LEVEL || !uint(request.baseSeed)
    || !Array.isArray(request.exclude) || request.exclude.length > 10000 || !request.exclude.every(uint)) throw Error('Invalid trip request');
  if(request.pinnedSeeds!==undefined&&(request.species!=='falcon'||!Array.isArray(request.pinnedSeeds)||request.pinnedSeeds.length!==3||new Set(request.pinnedSeeds).size!==3||!request.pinnedSeeds.every(uint)))throw Error('Invalid pinned preview.');
  const excluded = new Set(request.exclude);
  for (let attempt = 0; attempt < (request.pinnedSeeds?1:8); attempt++) {
    const seeds = request.pinnedSeeds??[0, 1, 2].map(i => (request.baseSeed + attempt * 104729 + i * 99991) >>> 0);
    if (seeds.some(seed => excluded.has(seed))) continue;
    try {
      const trip: GeneratedTrip = { version: CURRENT_TRIP_VERSION, difficulty: request.difficulty, seeds };
      const maps = generateBearTrip(request.species, request.difficulty, seeds);
      // Use real generated-trip state, including its deterministic prey phases.
      if ((request.species==='falcon'?certifyFalcon(maps,trip):hungrySpecies(request.species)?certifyApex(maps,trip):certifyTrip(maps, trip)).status === 'survived') return trip;
    } catch { /* An invalid layout may be retried, never a measured difficulty miss. */ }
  }
  throw Error(request.pinnedSeeds?'This saved Falcon preview could not pass the energy checks. Retry to prepare a new game.':'This trip could not be prepared. Try again for fresh trails.');
}
