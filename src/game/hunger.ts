import type { GameState, Hunger, Species } from './types';

export const HUNGER_INITIAL=360;
export const HUNGER_CAPACITY=480;
export const HUNGER_SATED=120;
export const hungrySpecies=(s:Species|undefined):boolean=>s==='wolf'||s==='bear';
export const hungerLabel=(s:GameState):'Sated'|'Hungry'|'Empty'=>!s.hunger||s.hunger.reserve>=HUNGER_SATED?'Sated':s.hunger.reserve>0?'Hungry':'Empty';
export const freshHunger=(entry=HUNGER_INITIAL):Hunger=>({entry,reserve:entry,expense:0,overflow:0});
/** All landing/path/Grab food refills before the single accepted-turn drain. No free score. */
export function refill(s:GameState,value:number):void {
  if(!s.hunger)return;
  const total=s.hunger.reserve+value;
  s.hunger.overflow+=Math.max(0,total-HUNGER_CAPACITY);
  s.hunger.reserve=Math.min(HUNGER_CAPACITY,total);
}
export function metabolize(s:GameState):void {
  if(!s.hunger)return;
  s.hunger.reserve--;s.hunger.expense++;
  if(s.hunger.reserve===0){s.status='caught';s.deathCause='starvation';s.message='Empty. Find food sooner on this trail.';}
}
const integer=(n:unknown,max=1_000_000_000):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=max;
function ledger(h:Hunger|undefined,entry:number,gross:number,turns:number):boolean {
  return !!h&&integer(h.entry,HUNGER_CAPACITY)&&h.entry===entry&&integer(h.reserve,HUNGER_CAPACITY)
    &&integer(h.expense)&&h.expense===turns&&integer(h.overflow,Math.max(0,entry+gross-HUNGER_CAPACITY))
    &&h.reserve===entry+gross-h.expense-h.overflow;
}
/** Receipt carry and exact cap overflow make reserve/net accounting independently checkable. */
export function validHunger(s:GameState):boolean {
  if(!hungrySpecies(s.species))return s.hunger===undefined&&s.deathCause===undefined&&s.status!=='home-hungry'&&s.completed.every(r=>r.hunger===undefined);
  if(!s.trip||s.trip.version<13||s.hidden||!Array.isArray(s.completed))return false;
  let entry=HUNGER_INITIAL;
  for(const [i,r] of s.completed.entries()){
    if(!ledger(r.hunger,entry,r.score,r.turns)||r.hunger!.reserve===0)return false;
    if(i<s.levelIndex)entry=r.hunger!.reserve;
  }
  if(!ledger(s.hunger,entry,s.levelScore,s.turn))return false;
  if((s.hunger!.reserve===0)!==(s.status==='caught'&&s.deathCause==='starvation'))return false;
  if(s.deathCause!==undefined&&s.deathCause!=='starvation')return false;
  if(s.status==='home-hungry'&&(s.species!=='bear'||hungerLabel(s)!=='Hungry'))return false;
  if(s.status==='won'&&s.species==='bear'&&hungerLabel(s)!=='Sated')return false;
  if(s.status==='between'||s.status==='won'||s.status==='home-hungry')return JSON.stringify(s.completed.at(-1)?.hunger)===JSON.stringify(s.hunger);
  return true;
}
