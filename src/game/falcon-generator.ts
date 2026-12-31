import { generateBuffetTrip } from './buffet-generator';
import { woodlandInventory,woodlandProfile } from './woodland-generator';
import { foodValue,validateMap } from '../calibration/generator';
import { FALCON_FOODS } from './player-falcon';
import type { FoodKind,Species } from './types';
export const falconProfile=(difficulty:number)=>woodlandProfile('owl',difficulty);
export function falconInventory(width:number,height:number):Partial<Record<FoodKind,number>>{
 const total=Object.values(woodlandInventory('owl',width,height)).reduce((n,v)=>n+(v??0),0);
 return Object.fromEntries(FALCON_FOODS.map((kind,i)=>[kind,Math.floor((total+FALCON_FOODS.length-1-i)/FALCON_FOODS.length)]));
}
/** v17 adds Falcon only; all fourteen existing species delegate exact v16 generation. */
export function generateFalconTrip(species:Species,start:number,seeds:readonly number[]){
 const maps=generateBuffetTrip(species==='falcon'?'owl':species,start,seeds);if(species!=='falcon')return maps;
 for(const map of maps){
  const level=map.level,stock=[...level.food,...level.beetles,...level.prey??[]];
  map.species='falcon';level.id='falcon-v17-'+map.difficulty+'-'+map.seed;
  level.food=[];level.beetles=[];level.snakes=[];
  level.prey=stock.map((p,i)=>{const kind=FALCON_FOODS[i%FALCON_FOODS.length];return {id:level.id+':food:'+i,kind,x:p.x,y:p.y,...(kind==='rabbit'?{boundRest:false}:kind==='squirrel'?{climbed:false}:{})};});
  level.competitors=(level.competitors??[]).map((p,i)=>({id:level.id+':rival:'+i,kind:'bobcat',x:p.x,y:p.y}));
  level.intro='Choose your flight. Slow to one square before stopping.';
  const errors=validateMap(level);if(errors.length)throw Error(errors.join(', '));map.foodValue=foodValue(level);
 }
 return maps;
}
