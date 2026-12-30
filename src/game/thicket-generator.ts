import { generateEncounterTrip } from './encounter-generator';
import { NPC_DIETS, PREDATOR_POOLS, COMPETITOR_POOLS, weighted } from './encounter-rules';
import { woodlandInventory, woodlandProfile } from './woodland-generator';
import { rocklandInventory, rocklandProfile } from './rockland-generator';
import { foodValue, validateMap } from '../calibration/generator';
import { random } from '../calibration/random';
import type { FoodKind, Species } from './types';

export const THICKET_VERSION='woodland-thicket-v1';
export const thicketSpecies=(s:Species):boolean=>['hedgehog','badger','moose'].includes(s);
export const thicketBase=(s:Species):Species=>s==='hedgehog'?'mouse':s==='badger'?'fox':'deer';
export const thicketProfile=(s:Species,d:number)=>s==='moose'?rocklandProfile('deer',d):woodlandProfile(thicketBase(s),d);
const cycle=(s:Species):readonly FoodKind[]=>s==='hedgehog'?['beetle','earthworm','caterpillar']:['earthworm','beetle','berry','mouse','hedgehog'];
export function thicketInventory(s:Species,w:number,h:number):Partial<Record<FoodKind,number>>{
  if(s==='moose'){const n=rocklandInventory('deer',w,h);return {shoots:n.shoots,twigs:n.clover,leaves:n.leaves};}
  const stock=woodlandInventory(thicketBase(s),w,h),n=Object.values(stock).reduce((a,b)=>a+b,0),kinds=cycle(s);
  return Object.fromEntries(kinds.map((kind,i)=>[kind,Math.floor((n+kinds.length-1-i)/kinds.length)]));
}
/** v12 only adds three modes. Existing modes delegate to frozen v11 unchanged. */
export function generateThicketTrip(species:Species,start:number,seeds:readonly number[]){
  if(!thicketSpecies(species))return generateEncounterTrip(species,start,seeds);
  return generateEncounterTrip(thicketBase(species),start,seeds).map(map=>{
    const level=map.level,rng=random((map.seed^0x294bc671)>>>0);
    level.id='thicket-v12-'+species+'-'+map.difficulty+'-'+map.seed;
    if(species==='moose'){
      level.food=level.food.map(p=>({...p,kind:p.kind==='clover'?'twigs':p.kind}));
      level.foodValues={shoots:3,leaves:6,twigs:4};
    }else{
      const stock=[...level.food,...level.beetles,...level.prey??[]],kinds=cycle(species);
      level.food=[];level.beetles=[];level.prey=[];delete level.foodValues;
      stock.forEach((p,i)=>{
        const kind=kinds[i%kinds.length],item={id:level.id+':food:'+i,x:p.x,y:p.y};
        if(kind==='beetle')level.beetles.push(item);
        else if(kind==='mouse'||kind==='hedgehog')level.prey!.push({...item,kind});
        else if(kind==='earthworm'||kind==='caterpillar'||kind==='berry')level.food.push({...item,kind});
      });
    }
    level.snakes=level.snakes.map(p=>({...p,kind:weighted(PREDATOR_POOLS[species],rng)}));
    level.competitors=level.competitors!.map(p=>({id:level.id+':'+p.id,x:p.x,y:p.y,kind:weighted(COMPETITOR_POOLS[species],rng)})).map(p=>({...p,...(p.kind==='deer'?{vaultRest:0}:{})}));
    level.intro=species==='hedgehog'?'Curl up for three turns. Watch for badgers.':species==='badger'?'Daze a nearby animal, then make your move.': 'Browse the woodland. Charge to push a nearby animal away.';
    const kinds=[...level.food.map(p=>p.kind),...(level.prey??[]).map(p=>p.kind)];
    if(kinds.some(k=>typeof k==='string'&&!NPC_DIETS[species].includes(k)))throw Error('Invalid thicket diet');
    const errors=validateMap(level);if(errors.length)throw Error(errors.join(', '));
    return {...map,species,level,foodValue:foodValue(level)};
  });
}
