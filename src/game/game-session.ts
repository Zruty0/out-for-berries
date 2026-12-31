import type { GameState } from './types';
import type { Store } from './storage';
import { SAVE_KEY,decodeSave,loadBest } from './storage';
import { levelsFor } from './engine';
import { DATA_PREFIX } from './progress-epoch';
import { mapNames } from './map-names';
export const SESSION_KEY=DATA_PREFIX+'named-games:v1';
export const SESSION_LOCK='out-for-berries:progress-v2';
export interface NamedRun { identity:string;epoch:number;names:string[];finished:boolean;bestBefore:number }
export interface GameSession { version:1;ended:number;active:NamedRun|null }
interface Journal extends GameSession { pending?:{before:string|null;after:string;next:GameSession} }
export const emptySession=():GameSession=>({version:1,ended:0,active:null});
export const gameIdentity=(s:GameState)=>(s.species??'mouse')+':'+(s.trip?`${s.trip.version}:${s.trip.difficulty}:${s.trip.seeds.join(',')}`:'classic');
export const endedGame=(s:GameState)=>s.status==='won'||s.status==='home-hungry';
const uint=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<1_000_000_000;
function valid(s:GameSession):boolean{
 if(!s||s.version!==1||!uint(s.ended))return false;const a=s.active;
 return a===null||!!a&&typeof a.identity==='string'&&a.identity.length>0&&a.identity.length<160&&uint(a.epoch)&&a.epoch<=s.ended&&typeof a.finished==='boolean'&&Number.isFinite(a.bestBefore)&&Math.abs(a.bestBefore)<=1e12&&Array.isArray(a.names)&&a.names.length===3&&new Set(a.names).size===3&&a.names.every(n=>typeof n==='string'&&/^[A-Z][a-z]+ [A-Z][a-z]+$/.test(n)&&n.length<60);
}
export function readSession(store:Store):GameSession{
 const raw=store.getItem(SESSION_KEY);if(raw===null)return emptySession();
 try{const s=JSON.parse(raw) as Journal;if(raw.length>8_000_000||!valid(s)||s.pending)throw Error();return s;}
 catch{throw Error('Game progress needs recovery. Reload before starting a new game.');}
}
/** Called under the shared Web Lock before reading the active save on startup.
 * Start is a durable intent: recover both writes, or preserve an unexpected newer save. */
export function recoverStart(store:Store):void{
 const raw=store.getItem(SESSION_KEY);if(!raw)return;
 let s:Journal;try{s=JSON.parse(raw);}catch{throw Error('Game progress could not be read.');}
 if(!valid(s))throw Error('Game progress could not be read.');if(!s.pending)return;
 const p=s.pending;if(!valid(p.next)||'pending' in p.next||!p.next.active||p.next.ended!==s.ended+(s.active&&!s.active.finished?1:0)||p.next.active.epoch!==p.next.ended||p.next.active.finished||p.next.active.names.length!==3||typeof p.after!=='string'||p.before!==null&&typeof p.before!=='string')throw Error('Invalid pending game.');
 const game=decodeSave(p.after);if(!game||gameIdentity(game)!==p.next.active.identity||game.turn!==0||game.levelIndex!==0||game.status!=='playing')throw Error('Invalid pending game.');
 const current=store.getItem(SAVE_KEY);
 if(current!==p.before&&current!==p.after){const {pending:_,...previous}=s;store.setItem(SESSION_KEY,JSON.stringify(previous));throw Error('Another tab changed the saved game. Reload its progress.');}
 if(current!==p.after)store.setItem(SAVE_KEY,p.after);
 store.setItem(SESSION_KEY,JSON.stringify(p.next));
}
/** Adopt pre-naming saves without inventing a historical completed-run count. */
export function adoptGame(store:Store,state:GameState|null):GameSession{
 const s=readSession(store);if(!state)return s;
 if(s.active?.identity===gameIdentity(state))return s;
 const next:GameSession={...s,active:{identity:gameIdentity(state),epoch:s.ended,names:mapNames(state.species??'mouse',state.trip?.difficulty??1,s.ended,levelsFor(state.species,state.trip)),finished:endedGame(state),bestBefore:loadBest(store,state.species,state.trip?.difficulty,state.trip?.version)}};
 store.setItem(SESSION_KEY,JSON.stringify(next));return next;
}
/** Terminal endings (including non-victories) count once; a caught game is still resumable. */
export function settleGame(store:Store,state:GameState):GameSession{
 const s=readSession(store);if(!endedGame(state)||!s.active||s.active.identity!==gameIdentity(state)||s.active.finished)return s;
 if(!uint(s.ended+1))throw Error('Game history is full.');
 const next={...s,ended:s.ended+1,active:{...s.active,finished:true}};store.setItem(SESSION_KEY,JSON.stringify(next));return next;
}
export const previewEpoch=(s:GameSession)=>s.ended+(s.active&&!s.active.finished?1:0);
/** Under the shared lock. Browser/worker previews do not write anything. */
export function startNamedGame(store:Store,expected:GameSession,before:string|null,state:GameState,names:string[]):GameSession{
 const current=readSession(store);
 if(store.getItem(SAVE_KEY)!==before||JSON.stringify(current)!==JSON.stringify(expected))throw Error('The new game preview is stale. Select the level again.');
 const epoch=previewEpoch(current);const next:GameSession={version:1,ended:epoch,active:{identity:gameIdentity(state),epoch,names:[...names],finished:false,bestBefore:loadBest(store,state.species,state.trip?.difficulty,state.trip?.version)}};
 if(!valid(next))throw Error('Invalid new game preview.');
 const after=JSON.stringify(state);store.setItem(SESSION_KEY,JSON.stringify({...current,pending:{before,after,next}}));recoverStart(store);return next;
}
export function currentNames(s:GameSession,state:GameState):string[]{
 return s.active?.identity===gameIdentity(state)?s.active.names:mapNames(state.species??'mouse',state.trip?.difficulty??1,0,levelsFor(state.species,state.trip));
}
