import { distance, neighbors, passable, same, tileAt } from './geometry';
import type { ActorRole, AnimalEffects, GameState, Level, Point } from './types';

export const curled=(a:AnimalEffects,turn:number):boolean=>(a.curlUntil??-1)>turn;
/** The zero endpoint remains visible until the next accepted action; protection is still exclusive. */
export const playerCurled=(s:GameState):boolean=>s.species==='hedgehog'&&(s.curlUntil??-1)>=s.turn;
export const curlCharge=(s:GameState):number=>playerCurled(s)?0:s.curlCharge??Math.max(0,Math.min(3,3-((s.curlReadyTurn??s.turn)-s.turn)));
export const canCurl=(state:GameState):boolean=>state.species==='hedgehog'&&state.status==='playing'&&!playerCurled(state)&&curlCharge(state)===3;
export const stunned=(a:AnimalEffects,turn:number):boolean=>(a.stunUntil??-1)>turn;
export const canStun=(a:AnimalEffects,turn:number):boolean=>turn>=(a.recoverUntil??0);
export const captureProtected=(a:AnimalEffects,turn:number):boolean=>curled(a,turn)||turn<(a.captureAfter??0);
export function startCurl(a:AnimalEffects,turn:number):void {a.curlUntil=turn+6;a.curlReadyTurn=turn+7;}
export function unroll(a:AnimalEffects,turn:number):void {
  delete a.curlUntil;a.curlReadyTurn=Math.max(a.curlReadyTurn??0,turn+1);a.captureAfter=turn+1;
  if('species'in a&&a.species==='hedgehog'){(a as GameState).curlCharge=0;delete a.curlReadyTurn;}
}
export function stun(a:AnimalEffects,turn:number,daze=false,legacyUnroll=false):void {
  a.stunUntil=turn+1;a.recoverUntil=turn+2;
  if(daze){
    if(a.dazeHitTurn!==undefined&&turn-a.dazeHitTurn<=4)a.fearUntil=turn+10;
    a.dazeHitTurn=turn;
    if(curled(a,turn)){unroll(a,turn);if(!legacyUnroll)delete a.captureAfter;}
  }
}
export function actor(state:GameState,id:string,role:ActorRole){
  return role==='predator'?state.snakes.find(p=>p.id===id):role==='competitor'?state.competitors?.find(p=>p.id===id):role==='prey'?state.prey?.find(p=>p.id===id):state.beetles.find(p=>p.id===id);
}
export const EFFECT_KEYS=['stunUntil','recoverUntil','dazeHitTurn','fearUntil','curlUntil','curlReadyTurn','captureAfter'] as const;
export function beforeDaze(state:GameState):GameState {
  if(!state.dazed)return state;
  const copy=structuredClone(state),a=actor(copy,state.dazed.id,state.dazed.actor)!;
  for(const k of EFFECT_KEYS)delete a[k];Object.assign(a,state.dazed.before);delete copy.dazed;
  return copy;
}
export function expireEffects(state:GameState):void {
  for(const a of [state,...state.snakes,...state.prey??[],...state.beetles,...state.competitors??[]]){
    for(const field of ['stunUntil','recoverUntil','fearUntil','curlUntil','curlReadyTurn','captureAfter'] as const)if(a[field]!==undefined&&(a===state&&field==='curlUntil'&&state.curlCharge!==undefined?a[field]!<state.turn:a[field]!<=state.turn))delete a[field];
    if(a.dazeHitTurn!==undefined&&a.dazeHitTurn+4<state.turn)delete a.dazeHitTurn;
  }
  if(state.dazeReadyTurn!==undefined&&state.dazeReadyTurn<=state.turn)delete state.dazeReadyTurn;
}
/** Fear is local movement away from the Badger, never a forced action of the player. */
export function fearStep(state:GameState,level:Level,a:Point):Point|null {
  const occupied=[state.mouse,...state.snakes,...state.prey??[],...state.beetles,...state.competitors??[]];
  const options=neighbors(a).filter(p=>passable(level,p)&&tileAt(level,p)!=='exit'&&!occupied.some(q=>same(p,q)));
  options.sort((p,q)=>distance(q,state.mouse)-distance(p,state.mouse));
  return options.find(p=>distance(p,state.mouse)>distance(a,state.mouse))??null;
}
/** Bounded saved windows; effects are only produced in the v12 modes. */
export function validEffects(state:GameState):boolean {
  const integer=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
  if(state.species==='hedgehog'&&(state.trip?.version??0)>=15&&state.curlCharge===undefined)return false;
  if(state.curlCharge!==undefined&&(state.species!=='hedgehog'||!integer(state.curlCharge)||state.curlCharge>3||state.curlUntil!==undefined&&state.curlCharge!==0))return false;
  const actors=[{a:state,kind:state.species,player:true},...state.snakes.map(a=>({a,kind:'predator',player:false})),...(state.prey??[]).map(a=>({a,kind:a.kind,player:false})),...state.beetles.map(a=>({a,kind:'beetle',player:false})),...(state.competitors??[]).map(a=>({a,kind:a.kind,player:false}))];
  for(const {a,kind,player} of actors){
    for(const field of ['stunUntil','recoverUntil','dazeHitTurn','fearUntil','curlUntil','curlReadyTurn','captureAfter'] as const){
      const n=a[field];if(n===undefined)continue;
      if(!integer(n)||(state.trip?.version??0)<12)return false;
      if(field==='curlUntil'||field==='curlReadyTurn'||field==='captureAfter'){
        if(kind!=='hedgehog'||(player&&field==='curlUntil'&&state.curlCharge!==undefined?n<state.turn:n<=state.turn)||n>state.turn+(field==='curlReadyTurn'?7:field==='curlUntil'?6:1))return false;
      }else{
        if(player||!['badger','moose'].includes(state.species??''))return false;
        if(field==='dazeHitTurn'){if(state.species!=='badger'||n>state.turn||n+4<state.turn)return false;}
        else if(n<=state.turn||n>state.turn+(field==='stunUntil'?1:field==='recoverUntil'?2:10))return false;
        if(field==='fearUntil'&&state.species!=='badger')return false;
      }
    }
    if(a.stunUntil!==undefined&&a.recoverUntil!==a.stunUntil+1)return false;
    if(a.curlUntil!==undefined&&!(player&&state.curlCharge!==undefined)&&(a.curlReadyTurn??0)<a.curlUntil+1)return false;
  }
  const pending=state.dazeReadyTurn===state.turn+2;
  if(pending!==!!state.dazed)return false;
  if(state.dazed){
    const d=state.dazed;
    if(typeof d!=='object'||!['predator','prey','beetle','competitor'].includes(d.actor)||!d.before||typeof d.before!=='object'||Array.isArray(d.before))return false;
    const a=actor(state,d.id,d.actor);if(!a||a.dazeHitTurn!==state.turn)return false;
    for(const [k,v] of Object.entries(d.before))if(!EFFECT_KEYS.includes(k as typeof EFFECT_KEYS[number])||!integer(v)||v>state.turn+10)return false;
    if(!canStun(d.before,state.turn))return false;
    const prior=beforeDaze(state);delete prior.dazeReadyTurn;
    if(!validEffects(prior))return false;
    const expected={...d.before};stun(expected,state.turn,true);
    if(EFFECT_KEYS.some(k=>a[k]!==expected[k])){
      // Only the exact old pending operation is compatible, never arbitrary relaxed effects.
      if((state.trip?.version??0)>13||!curled(d.before,state.turn))return false;
      const legacy={...d.before};stun(legacy,state.turn,true,true);
      if(EFFECT_KEYS.some(k=>a[k]!==legacy[k]))return false;
    }
  }
  return state.dazeReadyTurn===undefined||state.species==='badger'&&integer(state.dazeReadyTurn)&&state.dazeReadyTurn>state.turn&&state.dazeReadyTurn<=state.turn+2;
}
