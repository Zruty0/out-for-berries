import type { GameState,Species,Star } from './types';
import type { Store } from './storage';
import { completionStar,isVictory,starRank } from './awards';
import { DATA_PREFIX } from './progress-epoch';
export const ANIMAL_ROWS:readonly (readonly Species[])[]=[['mouse'],['rabbit','squirrel'],['deer','bobcat','raccoon'],['moose','fox','hedgehog','owl'],['bear','wolf','badger','snake','falcon']];
export const UNLOCK_ANIMALS=ANIMAL_ROWS.flat();
export const PROFILE_KEY=DATA_PREFIX+'animals:v1';
export const children=(species:Species):Species[]=>{
 const row=ANIMAL_ROWS.findIndex(r=>r.includes(species)),column=ANIMAL_ROWS[row]?.indexOf(species)??-1;
 return row>=0&&row<4?[ANIMAL_ROWS[row+1][column],ANIMAL_ROWS[row+1][column+1]]:[];
};
export const parents=(species:Species)=>UNLOCK_ANIMALS.filter(p=>children(p).includes(species));
export interface VictoryReceipt { run:string;star:Star;choice:Species|null }
export interface UnlockProfile { version:1;unlocked:Species[];wins:Record<string,VictoryReceipt> }
export const emptyProfile=():UnlockProfile=>({version:1,unlocked:['mouse'],wins:{}});
export const victoryKey=(s:GameState)=>(s.species??'mouse')+':'+(s.trip?.difficulty??1);
export const runKey=(s:GameState)=>victoryKey(s)+':'+(s.trip?`${s.trip.version}:${s.trip.seeds.join(',')}`:'classic');
const source=(id:string)=>id.split(':')[0] as Species;
const entries=(p:UnlockProfile,s:Species)=>Object.entries(p.wins).filter(([id])=>source(id)===s).sort(([a],[b])=>Number(a.split(':')[1])-Number(b.split(':')[1]));
export function unlockedAnimals(p:UnlockProfile):Set<Species>{
 const open=new Set<Species>(p.unlocked);
 for(const s of UNLOCK_ANIMALS)if(open.has(s))for(const [,r] of entries(p,s))if(r.choice&&children(s).includes(r.choice))open.add(r.choice);
 return open;
}
export const availableLevel=(p:UnlockProfile,s:Species)=>Math.min(98,Math.max(0,...entries(p,s).map(([id])=>Number(id.split(':')[1])))+1);
export const haloStars=(p:UnlockProfile,s:Species):Star[]=>entries(p,s).map(([,r])=>r.star).sort((a,b)=>starRank(b)-starRank(a)).slice(0,6);
/** Reconcile actual access, including alternate parents and multiple deferred victories. */
export function reconcile(p:UnlockProfile):UnlockProfile{
 const next=structuredClone(p);
 for(let pass=0;pass<15;pass++){
  let changed=false;
  for(const s of UNLOCK_ANIMALS){
   const open=unlockedAnimals(next),locked=children(s).filter(c=>!open.has(c)),pending=entries(next,s).filter(([,r])=>r.choice===null);
   if(locked.length&&pending.length>=locked.length)locked.forEach((child,i)=>{pending[i][1].choice=child;changed=true;});
  }
  if(!changed)break;
 }
 next.unlocked=UNLOCK_ANIMALS.filter(s=>unlockedAnimals(next).has(s));
 return next;
}
export function pendingRewards(p:UnlockProfile):{id:string;species:Species;choices:Species[]}[]{
 const open=unlockedAnimals(p);
 return UNLOCK_ANIMALS.flatMap(s=>{const pending=entries(p,s).find(([,r])=>r.choice===null),choices=children(s).filter(c=>!open.has(c));return pending&&choices.length?[{id:pending[0],species:s,choices}]:[];});
}
export function recordVictory(p:UnlockProfile,state:GameState):UnlockProfile{
 if(!isVictory(state)||!unlockedAnimals(p).has(state.species??'mouse'))return reconcile(p);
 const next=structuredClone(p),id=victoryKey(state),star=completionStar(state)!;
 if(!next.wins[id])next.wins[id]={run:runKey(state),star,choice:null};
 else if(starRank(star)>starRank(next.wins[id].star))next.wins[id].star=star;
 return reconcile(next);
}
export function claimReward(p:UnlockProfile,id:string,child:Species):UnlockProfile{
 const next=reconcile(p),pending=pendingRewards(next).find(r=>r.id===id);
 if(pending?.choices.includes(child)&&next.wins[id].choice===null)next.wins[id].choice=child;
 return reconcile(next);
}
export function decodeProfile(raw:string):UnlockProfile|null{
 try{
  if(raw.length>350_000)return null;
  const p=JSON.parse(raw) as UnlockProfile;
  if(!p||p.version!==1||!Array.isArray(p.unlocked)||!p.unlocked.includes('mouse')||new Set(p.unlocked).size!==p.unlocked.length||p.unlocked.some(s=>!UNLOCK_ANIMALS.includes(s))||!p.wins||typeof p.wins!=='object'||Array.isArray(p.wins)||Object.keys(p.wins).length>1470)return null;
  for(const [id,r] of Object.entries(p.wins)){
   const [s,n,...extra]=id.split(':'),level=Number(n);
   if(extra.length||!UNLOCK_ANIMALS.includes(s as Species)||!Number.isInteger(level)||level<1||level>98||n!==String(level))return null;
   if(!r||typeof r!=='object'||typeof r.run!=='string'||r.run.length>160||!r.run.length||!['bronze','silver','gold'].includes(r.star)||r.choice!==null&&!children(s as Species).includes(r.choice))return null;
  }
  const open=unlockedAnimals(p);if(p.unlocked.some(s=>s!=='mouse'&&!parents(s).some(parent=>open.has(parent))))return null;
  if(Object.keys(p.wins).some(id=>!open.has(source(id))))return null;
  return p;
 }catch{return null;}
}
export function loadProfile(store:Store):UnlockProfile{
 const raw=store.getItem(PROFILE_KEY);if(raw===null)return emptyProfile();
 const p=decodeProfile(raw);if(!p)throw Error('Animal progress could not be read. Reload before continuing.');return p;
}
