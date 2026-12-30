import { generateRocklandTrip } from './rockland-generator';
import { COMPETITOR_POOLS, PREDATOR_POOLS, NPC_DIETS, weighted, competitorCount } from './encounter-rules';
import { random, shuffle } from '../calibration/random';
import { key, passable, tileAt } from './geometry';
import { validateMap } from '../calibration/generator';
import type { DirectMap } from '../calibration/direct-generator';
import type { FoodKind, Species } from './types';
export const ENCOUNTER_VERSION='woodland-competitors-v1';
/** Separate encounter stream: v10 terrain, food identities, positions and prices are untouched. */
export function generateEncounterTrip(species:Species,start:number,seeds:readonly number[]):DirectMap[]{
  return generateRocklandTrip(species,start,seeds).map(map=>{
    const level=map.level,rng=random((map.seed^0x71c4a93d)>>>0);
    level.id='encounters-v11-'+species+'-'+map.difficulty+'-'+map.seed;
    level.snakes=map.difficulty===1?[]:level.snakes.map(p=>({...p,kind:weighted(PREDATOR_POOLS[species],rng)}));
    const kinds=new Set<FoodKind>([...level.food.map(p=>p.kind),...(level.prey??[]).map(p=>p.kind),...(level.beetles.length?['beetle' as const]:[])]);
    const pool=COMPETITOR_POOLS[species].filter(([kind])=>NPC_DIETS[kind].some(food=>kinds.has(food)));
    if(!pool.length)throw Error('No eligible competitors');
    const occupied=new Set([level.start,...level.food,...level.beetles,...level.prey??[],...level.snakes.map(p=>p.start)].map(key));
    const cells=shuffle(level.tiles.flatMap((row,y)=>row.flatMap((_,x)=>{const p={x,y};return passable(level,p)&&tileAt(level,p)!=='exit'&&!occupied.has(key(p))?[p]:[];})),rng);
    level.competitors=Array.from({length:competitorCount(map.difficulty)},(_,i)=>{
      const at=cells.pop();if(!at)throw Error('No competitor spawn cell');
      const kind=weighted(pool,rng);
      return {...at,id:level.id+':competitor:'+i,kind,...(kind==='squirrel'?{climbed:false}:kind==='rabbit'?{boundRest:false}:kind==='deer'?{vaultRest:0}:{})};
    });
    const errors=validateMap(level);if(errors.length)throw Error(errors.join(', '));
    return {...map,level,profile:{...map.profile,predators:level.snakes.length}};
  });
}
