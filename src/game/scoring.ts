import { falconInventory,falconProfile } from './falcon-generator';
import { buffetInventory } from './buffet-generator';
import { followupInventory } from './followup-generator';
import { browseInventory,BROWSE_VALUES } from './playtest-generator';
import { hungrySpecies } from './hunger';
import { apexInventory, apexProfile } from './apex-generator';
import type { FoodKind, GameState, GeneratedTrip, Species } from './types';
import { thicketSpecies, thicketProfile, thicketInventory } from './thicket-generator';
import { rocklandInventory,rocklandProfile,DEER_VALUES } from './rockland-generator';
import { raccoonInventory, raccoonProfile } from './raccoon-generator';
import { currentRabbitInventory } from './rabbit-forage';
import { rabbitInventory, rabbitProfile } from './rabbit-generator';
import { woodlandInventory, woodlandProfile } from './woodland-generator';
import { FOOD_KINDS, VALUES, RABBIT_FORAGE_VALUES } from './food';

export const SCORE_RATE = 1.025;
export const scoreMultiplier = (difficulty = 1): number => SCORE_RATE ** (difficulty - 1);

export const mapMultiplier = (trip: GeneratedTrip | undefined, index: number): number =>
  scoreMultiplier(trip ? trip.difficulty + (trip.version >= 2 ? index : 0) : 1);

/** Seed-independent ceiling for validating new level records, without constructing maps. */
export function directScoreCeiling(species: Species, level: number, version=10): number {
  const prices=(species==='deer'||species==='moose')?{...VALUES,...DEER_VALUES,...(version>=14?BROWSE_VALUES:{})}:species==='rabbit'&&version>=7?{...VALUES,...RABBIT_FORAGE_VALUES}:VALUES;
  return [0, 1, 2].reduce((sum, i) => {
    const p = species==='falcon'?falconProfile(level+i):hungrySpecies(species)?apexProfile(species,level+i):thicketSpecies(species)?thicketProfile(species,level+i):species==='deer'||species==='bobcat'?rocklandProfile(species,level+i):species==='raccoon' ? raccoonProfile(level+i) : species==='rabbit' ? rabbitProfile(level+i) : woodlandProfile(species, level + i);
    const inventory:Partial<Record<FoodKind,number>> = species==='falcon'?falconInventory(p.width,p.height):version>=14&&(species==='deer'||species==='moose')?browseInventory(species,p.width,p.height):hungrySpecies(species)?(version>=16?buffetInventory:version>=15?followupInventory:apexInventory)(species,p.width,p.height):thicketSpecies(species)?thicketInventory(species,p.width,p.height):species==='deer'||species==='bobcat'?rocklandInventory(species,p.width,p.height):species==='raccoon' ? raccoonInventory(p.width,p.height) : species==='rabbit' ? (version>=7?currentRabbitInventory:rabbitInventory)(p.width,p.height) : woodlandInventory(species,p.width,p.height);
    return sum + FOOD_KINDS.reduce((n, kind) => n + (inventory[kind] ?? 0) * prices[kind], 0) * scoreMultiplier(level + i);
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
  const expense=state.completed.reduce((sum,r)=>sum+(r.hunger?.expense??0),0)+(state.status==='playing'?(state.hunger?.expense??0):0);
  const grossExact=weighted-penalties, exact=grossExact-expense;
  return { raw, multiplier, penalties, expense, grossExact, exact, score: Math.round(exact) || 0 };
}
