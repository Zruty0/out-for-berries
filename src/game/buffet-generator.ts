import { generateFollowupTrip,followupInventory } from './followup-generator';
import { foodValue,validateMap } from '../calibration/generator';
import type { FoodKind,Species } from './types';

// Keep every Deer slot; replace half the Rabbit/Squirrel/Raccoon slots with stationary forage.
export const BEAR_BUFFET:readonly FoodKind[]=['berry','acorn','mushroom','rabbit','deer','squirrel','raccoon','berry','acorn','mushroom','berry','deer','acorn','mushroom'];
export function buffetInventory(species:Species,width:number,height:number):Partial<Record<FoodKind,number>>{
 const old=followupInventory(species,width,height);if(species!=='bear')return old;
 const total=Object.values(old).reduce((a,b)=>a+(b??0),0),stock:Partial<Record<FoodKind,number>>={};
 for(let i=0;i<total;i++){const kind=BEAR_BUFFET[i%BEAR_BUFFET.length];stock[kind]=(stock[kind]??0)+1;}
 return stock;
}
/** v16 changes Bear's food mix only. All other species and v1–v15 inventories stay frozen. */
export function generateBuffetTrip(species:Species,start:number,seeds:readonly number[]){
 const maps=generateFollowupTrip(species,start,seeds);if(species!=='bear')return maps;
 for(const map of maps){
  const level=map.level,oldId=level.id;
  const stock=[...level.food,...level.prey??[]].sort((a,b)=>Number(a.id.split(':').at(-1))-Number(b.id.split(':').at(-1)));
  level.id='buffet-v16-bear-'+map.difficulty+'-'+map.seed;level.food=[];level.prey=[];
  stock.forEach((p,i)=>{
   const kind=BEAR_BUFFET[i%BEAR_BUFFET.length],item={id:level.id+':food:'+i,x:p.x,y:p.y};
   if(kind==='berry'||kind==='acorn'||kind==='mushroom')level.food.push({...item,kind});
   else if(kind==='rabbit'||kind==='deer'||kind==='squirrel'||kind==='raccoon')level.prey!.push({...item,kind,...(kind==='rabbit'?{boundRest:false}:kind==='deer'?{vaultRest:0}:kind==='squirrel'?{climbed:false}:{})});
  });
  level.competitors=level.competitors!.map(p=>({...p,id:p.id.replace(oldId,level.id)}));
  level.intro='Gather nearby forage. Big game is worth the chase.';
  const errors=validateMap(level);if(errors.length)throw Error(errors.join(', '));map.foodValue=foodValue(level);
 }
 return maps;
}
