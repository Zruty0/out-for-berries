import { generateApexTrip } from './apex-generator';
import { weighted, type Weighted } from './encounter-rules';
import { random } from '../calibration/random';
import { foodValue } from '../calibration/generator';
import type { FoodKind,PredatorKind,Species } from './types';

export const PLAYTEST_VERSION='woodland-playtest-v1';
export const HEDGEHOG_PREDATORS:Weighted<PredatorKind>=[['wolf',60],['fox',20],['badger',20]];
export const BROWSE_VALUES={shoots:6,clover:8,twigs:8,leaves:12};
export function browseInventory(species:Species,width:number,height:number):Partial<Record<FoodKind,number>>{
 const scale=width*height/192;
 return {shoots:Math.round(10*scale),[species==='moose'?'twigs':'clover']:Math.round(8*scale),leaves:Math.round(3*scale)};
}
/** V14 wraps frozen v13. Independent encounter stream changes kinds, never placements/counts. */
export function generatePlaytestTrip(species:Species,start:number,seeds:readonly number[]){
 const maps=generateApexTrip(species,start,seeds);
 if(species==='hedgehog')for(const map of maps){
  const rng=random((map.seed^0x164ce91)>>>0);
  map.level.id='playtest-v14-'+map.level.id;
  map.level.snakes=map.level.snakes.map(p=>({...p,kind:weighted(HEDGEHOG_PREDATORS,rng)}));
  map.level.intro='Curl up for six turns. Watch for badgers.';
 }
 if(species==='deer'||species==='moose')for(const map of maps){
  const level=map.level,counts=browseInventory(species,level.width,level.height),keep=new Set<string>();
  // Existing order spreads each kind through sectors. Thin that order, without changing any site.
  for(const [kind,count] of Object.entries(counts)){
   const stock=level.food.filter(p=>p.kind===kind);
   if(count>stock.length)throw Error('Insufficient browse inventory');
   for(let i=0;i<count;i++)keep.add(stock[Math.floor(i*stock.length/count)].id);
  }
  level.id='playtest-v14-'+level.id;level.food=level.food.filter(p=>keep.has(p.id));
  level.foodValues=Object.fromEntries(Object.keys(counts).map(k=>[k,BROWSE_VALUES[k as keyof typeof BROWSE_VALUES]]));
  map.foodValue=foodValue(level);
 }
 return maps;
}
