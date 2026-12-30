import { generatePlaytestTrip } from './playtest-generator';
import { woodlandInventory } from './woodland-generator';
import { weighted } from './encounter-rules';
import { random } from '../calibration/random';
import { foodValue,validateMap } from '../calibration/generator';
import { hungrySpecies } from './hunger';
import type { FoodKind,Species } from './types';

export const APEX_RIVALS=[['wolf',50],['bear',50]] as const;
const cycle=(species:Species):readonly FoodKind[]=>species==='wolf'
 ?['rabbit','deer','moose','fox','bobcat']
 :['berry','acorn','mushroom','rabbit','deer','squirrel','raccoon'];
export function followupInventory(species:Species,width:number,height:number):Partial<Record<FoodKind,number>>{
 const total=Object.values(woodlandInventory(species==='bear'?'squirrel':'fox',width,height)).reduce((a,b)=>a+b,0),kinds=cycle(species);
 return Object.fromEntries(kinds.map((kind,i)=>[kind,Math.floor((total+kinds.length-1-i)/kinds.length)]));
}
/** New roles/inventories belong to v15 only; no historical map, identity or receipt changes. */
export function generateFollowupTrip(species:Species,start:number,seeds:readonly number[]){
 const maps=generatePlaytestTrip(species,start,seeds);
 if(!hungrySpecies(species))return maps;
 for(const map of maps){
  const level=map.level,stock=[...level.food,...level.beetles,...level.prey??[]],kinds=cycle(species),rng=random((map.seed^0x15a9e47)>>>0);
  level.id='followup-v15-'+species+'-'+map.difficulty+'-'+map.seed;
  level.food=[];level.prey=[];level.beetles=[];
  stock.forEach((p,i)=>{
   const kind=kinds[i%kinds.length],item={id:level.id+':food:'+i,x:p.x,y:p.y};
   if(kind==='berry'||kind==='acorn'||kind==='mushroom')level.food.push({...item,kind});
   else if(kind==='rabbit'||kind==='deer'||kind==='moose'||kind==='fox'||kind==='bobcat'||kind==='squirrel'||kind==='raccoon')level.prey!.push({...item,kind,...(kind==='rabbit'?{boundRest:false}:kind==='deer'?{vaultRest:0}:kind==='squirrel'?{climbed:false}:{})});
  });
  level.competitors=level.competitors!.map(p=>({id:level.id+':'+p.id,x:p.x,y:p.y,kind:weighted(APEX_RIVALS,rng)}));
  level.intro=species==='wolf'?'One square at a time. Hungry wolves act more often than other animals.':'Gather nearby food. Tree-sheltered squirrels stay out of reach.';
  const errors=validateMap(level);if(errors.length)throw Error(errors.join(', '));
  map.foodValue=foodValue(level);
 }
 return maps;
}
