import { generateThicketTrip } from './thicket-generator';
import { COMPETITOR_POOLS, weighted } from './encounter-rules';
import { woodlandInventory, woodlandProfile } from './woodland-generator';
import { foodValue, validateMap } from '../calibration/generator';
import { random } from '../calibration/random';
import { hungrySpecies } from './hunger';
import type { FoodKind, Species } from './types';

export const APEX_VERSION='woodland-apex-v1';
export const apexProfile=(s:Species,d:number)=>({...woodlandProfile(s==='bear'?'squirrel':'fox',d),predators:0});
const cycle=(s:Species):readonly FoodKind[]=>s==='wolf'?['rabbit','deer','moose']:['berry','acorn','mushroom','rabbit','deer'];
export function apexInventory(s:Species,w:number,h:number):Partial<Record<FoodKind,number>>{
  const stock=woodlandInventory(s==='bear'?'squirrel':'fox',w,h),n=Object.values(stock).reduce((a,b)=>a+b,0),kinds=cycle(s);
  return Object.fromEntries(kinds.map((kind,i)=>[kind,Math.floor((n+kinds.length-1-i)/kinds.length)]));
}
/** Freeze v12. Only new modes and Deer's explicitly approved Bear pool change in v13. */
export function generateApexTrip(species:Species,start:number,seeds:readonly number[]){
  if(!hungrySpecies(species)){
    const maps=generateThicketTrip(species,start,seeds);
    if(species==='deer')for(const m of maps){
      const rng=random((m.seed^0x15bea47)>>>0);
      m.level.id='apex-v13-'+m.level.id;
      m.level.snakes=m.level.snakes.map(p=>({...p,kind:weighted([['wolf',75],['bear',25]] as const,rng)}));
    }
    return maps;
  }
  return generateThicketTrip(species==='bear'?'squirrel':'fox',start,seeds).map(map=>{
    const level=map.level,rng=random((map.seed^0x31ac562)>>>0);
    level.id='apex-v13-'+species+'-'+map.difficulty+'-'+map.seed;
    const stock=[...level.food,...level.beetles,...level.prey??[]],kinds=cycle(species);
    level.food=[];level.beetles=[];level.prey=[];level.snakes=[];delete level.foodValues;
    stock.forEach((p,i)=>{
      const kind=kinds[i%kinds.length],item={id:level.id+':food:'+i,x:p.x,y:p.y};
      if(kind==='rabbit'||kind==='deer'||kind==='moose')level.prey!.push({...item,kind,...(kind==='rabbit'?{boundRest:false}:kind==='deer'?{vaultRest:0}:{})});
      else if(kind==='berry'||kind==='acorn'||kind==='mushroom')level.food.push({...item,kind});
    });
    level.competitors=level.competitors!.map(p=>{
      const kind=weighted(COMPETITOR_POOLS[species],rng);
      return {id:level.id+':'+p.id,x:p.x,y:p.y,kind,...(kind==='squirrel'?{climbed:false}:{})};
    });
    level.intro=species==='bear'?'Gather beside each step. Come home Sated.':'Hunt to keep going. Hungry steps reach farther.';
    const errors=validateMap(level);if(errors.length)throw Error(errors.join(', '));
    return {...map,species,level,profile:{...map.profile,predators:0},foodValue:foodValue(level)};
  });
}
