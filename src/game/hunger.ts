import { completionStar } from './awards';
import {usesFalconEnergy} from './falcon-energy';
import type { FoodKind, GameState, Hunger, Species, Tally } from './types';

// Frozen v13 constants; custom offline catalogs without a trip also retain this profile.
export const HUNGER_INITIAL=360;
export const HUNGER_CAPACITY=480;
export const HUNGER_SATED=120;
export const hungrySpecies=(s:Species|undefined):boolean=>s==='wolf'||s==='bear';
export const currentHunger=(s:GameState):boolean=>(s.trip?.version??0)>=14;
export const hungerProfile=(s:GameState)=>currentHunger(s)
  ?{initial:75,capacity:200,sated:100,drain:3}
  :{initial:HUNGER_INITIAL,capacity:HUNGER_CAPACITY,sated:HUNGER_SATED,drain:1};
export const NUTRITION:Record<'wolf'|'bear',Partial<Record<FoodKind,number>>>={
  wolf:{rabbit:35,deer:55,moose:75,fox:35,bobcat:45,raccoon:35,squirrel:25},bear:{berry:4,acorn:4,mushroom:8,rabbit:25,deer:45,squirrel:20,raccoon:35,fox:35,bobcat:45},
};
export const nutrition=(s:GameState,kind:FoodKind,raw:number):number=>currentHunger(s)?NUTRITION[s.species as 'wolf'|'bear']?.[kind]??0:raw;
const nutritionTally=(s:GameState,t:Tally)=>Object.entries(NUTRITION[s.species as 'wolf'|'bear']).reduce((n,[k,v])=>n+(t[k as FoodKind]??0)*v!,0);
export const hungerLabel=(s:GameState):'Sated'|'Hungry'|'Empty'=>!s.hunger||s.hunger.reserve>=hungerProfile(s).sated?'Sated':s.hunger.reserve>0?'Hungry':'Empty';
export const freshHunger=(entry=HUNGER_INITIAL):Hunger=>({entry,reserve:entry,expense:0,overflow:0});
/** Same 0..200 display for old saves, without rewriting their earned reserve or ledger. */
export function hungerGauge(s:GameState):number {
  const r=s.hunger?.reserve??0,p=hungerProfile(s);
  return r<p.sated?100*r/p.sated:100+100*(r-p.sated)/(p.capacity-p.sated);
}
/** All landing/path/Grab nutrition refills before the accepted-turn drain. No free score. */
export function refill(s:GameState,value:number):void {
  if(!s.hunger)return;
  const total=s.hunger.reserve+value,cap=hungerProfile(s).capacity;
  s.hunger.overflow+=Math.max(0,total-cap);
  s.hunger.reserve=Math.min(cap,total);
}
export function metabolize(s:GameState):void {
  if(!s.hunger)return;
  s.hunger.reserve=Math.max(0,s.hunger.reserve-hungerProfile(s).drain);
  // Metabolic SCORE expense is independently one point per accepted action, not nutrition drain.
  s.hunger.expense++;
  if(s.hunger.reserve===0){s.status='caught';s.deathCause='starvation';s.message='Empty. Find food sooner on this trail.';}
}
const integer=(n:unknown,max=1_000_000_000):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=max;
function ledger(s:GameState,h:Hunger|undefined,entry:number,gross:number,tally:Tally,turns:number):boolean {
  const p=hungerProfile(s),intake=currentHunger(s)?nutritionTally(s,tally):gross;
  if(!h||!integer(h.entry,p.capacity)||h.entry!==entry||!integer(h.reserve,p.capacity)||!integer(h.expense)||h.expense!==turns||!integer(h.overflow,Math.max(0,entry+intake-p.capacity)))return false;
  const balance=entry+intake-turns*p.drain-h.overflow;
  // Only the last drain can cross zero; there are no actions after starvation.
  return balance> -p.drain&&h.reserve===Math.max(0,balance);
}
/** Called after map-owned tally/value/conservation validation. No arbitrary saved nutrition credit. */
export function validHunger(s:GameState):boolean {
  if(!hungrySpecies(s.species))return s.hunger===undefined&&(s.deathCause===undefined||usesFalconEnergy(s)&&s.deathCause==='exhaustion')&&s.status!=='home-hungry'&&s.completed.every(r=>r.hunger===undefined);
  if(!s.trip||s.trip.version<13||s.hidden||!Array.isArray(s.completed))return false;
  let entry=hungerProfile(s).initial;
  for(const [i,r] of s.completed.entries()){
    if(!ledger(s,r.hunger,entry,r.score,r.food,r.turns)||r.hunger!.reserve===0)return false;
    if(i<s.levelIndex)entry=r.hunger!.reserve;
  }
  if(!ledger(s,s.hunger,entry,s.levelScore,s.tally,s.turn))return false;
  if((s.hunger!.reserve===0)!==(s.status==='caught'&&s.deathCause==='starvation'))return false;
  if(s.deathCause!==undefined&&s.deathCause!=='starvation')return false;
  const hungry=hungerLabel(s)==='Hungry',wolfWithoutAward=s.species==='wolf'&&hungry&&!completionStar({...s,status:'won'});
  if(s.status==='home-hungry'&&(!hungry||s.species!=='bear'&&!wolfWithoutAward))return false;
  if(s.status==='won'&&(s.species==='bear'&&hungry||wolfWithoutAward))return false;
  if(s.status==='between'||s.status==='won'||s.status==='home-hungry')return JSON.stringify(s.completed.at(-1)?.hunger)===JSON.stringify(s.hunger);
  return true;
}
