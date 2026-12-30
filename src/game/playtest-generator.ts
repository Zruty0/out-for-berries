import { generateApexTrip } from './apex-generator';
import { weighted, type Weighted } from './encounter-rules';
import { random } from '../calibration/random';
import type { PredatorKind,Species } from './types';

export const PLAYTEST_VERSION='woodland-playtest-v1';
export const HEDGEHOG_PREDATORS:Weighted<PredatorKind>=[['wolf',60],['fox',20],['badger',20]];
/** V14 wraps frozen v13. Independent encounter stream changes kinds, never placements/counts. */
export function generatePlaytestTrip(species:Species,start:number,seeds:readonly number[]){
 const maps=generateApexTrip(species,start,seeds);
 if(species==='hedgehog')for(const map of maps){
  const rng=random((map.seed^0x164ce91)>>>0);
  map.level.id='playtest-v14-'+map.level.id;
  map.level.snakes=map.level.snakes.map(p=>({...p,kind:weighted(HEDGEHOG_PREDATORS,rng)}));
  map.level.intro='Curl up for six turns. Watch for badgers.';
 }
 return maps;
}
