import { generateWildlifeTrip } from './wildlife-generator';
import { woodlandInventory, woodlandProfile } from './woodland-generator';
import { foodValue } from '../calibration/generator';
import type { DirectMap } from '../calibration/direct-generator';
import type { FoodKind, Species } from './types';

export const RACCOON_VERSION='woodland-forager-v1';
export const raccoonProfile=(difficulty:number)=>woodlandProfile('fox',difficulty);
export function raccoonInventory(width:number,height:number):Partial<Record<FoodKind,number>>{
  const base=woodlandInventory('fox',width,height),n=base.mouse!+base.squirrel!;
  return {berry:base.berry,egg:Math.floor((n+3)/4),beetle:Math.floor((n+2)/4),mouse:Math.floor((n+1)/4),snake:Math.floor(n/4)};
}
/** v9 adds Raccoon; every older species retains its exact v8 map and inventory. */
export function generateForagerTrip(species:Species,start:number,seeds:readonly number[]):DirectMap[]{
  const maps=generateWildlifeTrip(species==='raccoon'?'fox':species,start,seeds);
  if(species!=='raccoon')return maps;
  return maps.map(map=>{
    const level=map.level,stock=level.prey!;level.prey=[];level.beetles=[];
    level.id='raccoon-v9-'+start+'-'+map.seed;
    level.intro='Step past dinner. Grab gathers food within reach.';
    for(const [i,p] of stock.entries()){
      const item={id:p.id,x:p.x,y:p.y};
      if(i%4===0)level.food.push({...item,kind:'egg'});
      else if(i%4===1)level.beetles.push(item);
      else level.prey.push({...item,kind:i%4===2?'mouse':'snake'});
    }
    return {...map,species,level,foodValue:foodValue(level)};
  });
}
