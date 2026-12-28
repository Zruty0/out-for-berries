import { generateMeadowTrip } from './rabbit-generator';
import { foodValue } from '../calibration/generator';
import { RABBIT_FORAGE_VALUES } from './food';
import type { DirectMap } from '../calibration/direct-generator';
import type { Species } from './types';

export const RABBIT_FORAGE_VERSION='meadow-rabbit-v2';
export function currentRabbitInventory(width:number,height:number){
  const scale=width*height/192;
  return {shoots:Math.round(20*scale),clover:Math.round(16*scale),dandelion:Math.round(6*scale)};
}
/** v7 thins Rabbit forage only; v6 terrain, actors and all other species stay unchanged. */
export function generateForageTrip(species:Species,start:number,seeds:readonly number[]):DirectMap[]{
  const maps=generateMeadowTrip(species,start,seeds);
  if(species!=='rabbit')return maps;
  return maps.map(map=>{
    const level=map.level,inventory=currentRabbitInventory(level.width,level.height),keep=new Set<string>();
    // Original order cycles through spatial sectors. Evenly thin each kind across that order.
    for(const kind of ['shoots','clover','dandelion'] as const){
      const stock=level.food.filter(f=>f.kind===kind),count=inventory[kind];
      if(count>stock.length)throw Error('Insufficient Rabbit forage inventory');
      for(let i=0;i<count;i++)keep.add(stock[Math.floor(i*stock.length/count)].id);
    }
    level.id=level.id.replace('rabbit-v6-','rabbit-v7-');
    level.food=level.food.filter(f=>keep.has(f.id));
    level.foodValues={...RABBIT_FORAGE_VALUES};
    return {...map,foodValue:foodValue(level)};
  });
}
