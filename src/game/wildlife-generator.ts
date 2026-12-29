import { generateForageTrip } from './rabbit-forage';
import { foodValue } from '../calibration/generator';
import type { DirectMap } from '../calibration/direct-generator';
import type { Species, PredatorKind } from './types';

export const WILDLIFE_VERSION='woodland-wildlife-v1';
const pools:Partial<Record<Species,readonly PredatorKind[]>>={
  mouse:['snake','raccoon','fox','owl'],snake:['raccoon','fox','owl'],
  squirrel:['fox','owl','falcon'],rabbit:['fox','owl','falcon'],
};
/** v8 replaces population slots, never terrain, total actors or the food-point budget. */
export function generateWildlifeTrip(species:Species,start:number,seeds:readonly number[]):DirectMap[]{
  return generateForageTrip(species,start,seeds).map(map=>{
    const level=map.level,pool=pools[species];
    level.id='wildlife-v8-'+level.id;
    if(pool)level.snakes.forEach((p,i)=>{p.kind=pool[i%pool.length];});
    if(species==='fox'||species==='owl'){
      const mice=level.prey!.filter(p=>p.kind==='mouse');
      // Replace half the mice in complete six-mouse groups: 3×30 = 45+25+20.
      // IDs/sites stay fixed, as do every other animal and all static food.
      for(let i=0;i+5<mice.length;i+=6){
        Object.assign(mice[i],{kind:'rabbit',boundRest:false});
        mice[i+1].kind='snake';mice[i+2].kind='lizard';
      }
    }
    return {...map,foodValue:foodValue(level)};
  });
}
