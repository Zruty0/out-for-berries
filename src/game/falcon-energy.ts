import {falconMoves} from './falcon';
import {falconAir,falconLanding} from './player-falcon';
import {key,tileAt} from './geometry';
import type {GameState,Level,Point} from './types';

export const FALCON_ENERGY_VERSION=19;
export const usesFalconEnergy=(s:Pick<GameState,'species'|'trip'>):boolean=>s.species==='falcon'&&s.trip?.version===FALCON_ENERGY_VERSION;
/** Terrain/momentum floor only. No NPC, food, score or certificate feedback. */
export function terrainFlightTurns(level:Level):number{
 const queue:{p:Point;heading:Point|null;steps:number;turns:number}[]=[{p:level.start,heading:null,steps:0,turns:0}];
 const encode=(p:Point,h:Point|null,n:number)=>key(p)+':'+(n?h?.x+','+h?.y+':'+n:'stop');
 const seen=new Set([encode(level.start,null,0)]);
 for(let i=0;i<queue.length;i++){
  const node=queue[i];if(tileAt(level,node.p)==='exit')return node.turns;
  for(const steps of falconMoves(node.heading??undefined,node.steps)){
   let to=node.p;const path=steps.map(d=>to={x:to.x+d.x,y:to.y+d.y}),heading=steps.at(-1)??null,n=steps.length;
   if(n&&(!path.every(p=>falconAir(level,p))||!falconLanding(level,to)||path.slice(0,-1).some(p=>tileAt(level,p)==='exit')))continue;
   if(n===2&&tileAt(level,to)!=='exit'&&!falconMoves(heading!,2).filter(s=>s.length===1).some(s=>falconLanding(level,{x:to.x+s[0].x,y:to.y+s[0].y})))continue;
   const id=encode(to,heading,n);if(seen.has(id))continue;seen.add(id);queue.push({p:to,heading,steps:n,turns:node.turns+1});
  }
 }
 throw Error('No terrain flight exit route.');
}
const capacities=new WeakMap<Level,number>();
/** Frozen profile 19. Generated levels are immutable. Tune future trips via a NEW profile/version. */
export function falconEnergyCapacity(level:Level):number{
 let capacity=capacities.get(level);if(capacity!==undefined)return capacity;
 const area=level.tiles.reduce((sum,row,y)=>sum+row.filter((_,x)=>falconAir(level,{x,y})).length,0);
 capacity=Math.max(60,Math.ceil(area*.35),terrainFlightTurns(level)+20);capacities.set(level,capacity);return capacity;
}
export const falconEnergyRemaining=(s:GameState,level:Level):number=>falconEnergyCapacity(level)-s.turn;
export const lowFalconEnergy=(s:GameState,level:Level):boolean=>falconEnergyRemaining(s,level)<=Math.max(10,Math.ceil(falconEnergyCapacity(level)*.2));
export function exhaustFalcon(s:GameState,level:Level):void{
 if(usesFalconEnergy(s)&&s.status==='playing'&&falconEnergyRemaining(s,level)<=0){s.status='caught';s.deathCause='exhaustion';s.message='Out of energy. Try a shorter route.';}
}
/** No mutable energy ledger: the trip version and original map determine its allowance. */
export function validFalconEnergy(s:GameState,levels:readonly Level[]):boolean{
 if('energy' in s)return false;
 if(!usesFalconEnergy(s))return s.deathCause!=='exhaustion';
 if(s.hunger!==undefined||s.deathCause!==undefined&&s.deathCause!=='exhaustion')return false;
 const remaining=falconEnergyRemaining(s,levels[s.levelIndex]);
 if(remaining<0||s.completed.some((r,i)=>r.turns>falconEnergyCapacity(levels[i])))return false;
 if(s.deathCause==='exhaustion')return s.status==='caught'&&remaining===0&&tileAt(levels[s.levelIndex],s.mouse)!=='exit';
 return remaining>0||s.status==='between'||s.status==='won';
}
