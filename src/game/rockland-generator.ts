import { generateForagerTrip } from './raccoon-generator';
import { currentRabbitInventory } from './rabbit-forage';
import { rabbitProfile } from './rabbit-generator';
import { woodlandInventory, woodlandProfile } from './woodland-generator';
import { foodValue } from '../calibration/generator';
import type { DirectMap } from '../calibration/direct-generator';
import type { FoodKind, Species } from './types';

export const ROCKLAND_VERSION='woodland-rockland-v1';
export const DEER_VALUES={shoots:3,clover:4,leaves:6} as const;
export const rocklandProfile=(species:Species,difficulty:number)=>species==='deer'?rabbitProfile(difficulty):woodlandProfile('fox',difficulty);
export function rocklandInventory(species:Species,width:number,height:number):Partial<Record<FoodKind,number>>{
  if(species==='deer'){const n=currentRabbitInventory(width,height);return {shoots:n.shoots,clover:n.clover,leaves:n.dandelion};}
  const base=woodlandInventory('fox',width,height),n=base.mouse!+base.squirrel!+base.berry!;
  return {mouse:Math.floor((n+4)/5)+Math.floor((n+3)/5)+Math.floor(n/5),squirrel:Math.floor((n+2)/5),rabbit:Math.floor((n+1)/5)};
}
/** v10 adds Deer/Bobcat only. The previous seven species keep their exact v9 maps. */
export function generateRocklandTrip(species:Species,start:number,seeds:readonly number[]):DirectMap[]{
  const maps=generateForagerTrip(species==='deer'?'rabbit':species==='bobcat'?'fox':species,start,seeds);
  if(species!=='deer'&&species!=='bobcat')return maps;
  return maps.map(map=>{
    const level=map.level;level.id=species+'-v10-'+start+'-'+map.seed;
    level.snakes=level.snakes.map(p=>({...p,kind:'wolf'}));
    if(species==='deer'){
      level.food=level.food.map(p=>({...p,kind:p.kind==='dandelion'?'leaves':p.kind}));level.foodValues={...DEER_VALUES};
      level.intro='Browse along the trail. Vault over rocks to leave wolves behind.';
    }else{
      const stock=[...level.prey!,...level.food];level.food=[];level.beetles=[];
      level.prey=stock.map((p,i)=>{const kind=(['mouse','mouse','squirrel','rabbit','mouse'] as const)[i%5];return {id:p.id,x:p.x,y:p.y,kind,...(kind==='squirrel'?{climbed:false}:kind==='rabbit'?{boundRest:false}:{})};});
      level.intro='Take the high ground. Rocks hide you from small prey and shelter you from wolves.';
    }
    return {...map,species,level,foodValue:foodValue(level)};
  });
}
