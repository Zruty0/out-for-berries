import { generateFalconTrip } from './falcon-generator';
import { weighted, type Weighted } from './encounter-rules';
import { random } from '../calibration/random';
import type { PredatorKind,Species } from './types';

export const BEAR_PREDATOR_POOLS:Partial<Record<Species,Weighted<PredatorKind>>>={
 deer:[['wolf',60],['bear',40]],
 moose:[['wolf',75],['bear',25]],
 rabbit:[['fox',30],['wolf',20],['owl',20],['falcon',20],['bear',10]],
};
/** v18 replaces predator kinds only. Counts, terrain, food, rivals and old generators stay frozen. */
export function generateBearTrip(species:Species,start:number,seeds:readonly number[]){
 const maps=generateFalconTrip(species,start,seeds),pool=BEAR_PREDATOR_POOLS[species];
 if(!pool)return maps;
 for(const map of maps){
  const rng=random((map.seed^0x18bea47)>>>0);
  map.level.id='bear-v18-'+species+'-'+map.difficulty+'-'+map.seed;
  map.level.snakes=map.level.snakes.map(p=>({...p,kind:weighted(pool,rng)}));
 }
 return maps;
}
