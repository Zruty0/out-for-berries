import { certifyPlaytestApex } from './playtest-certificate';
import { createEngine } from './engine';
import { HUNGER_SATED } from './hunger';
import { foodValue } from '../calibration/generator';
import { key, neighbors, tileAt } from './geometry';
import type { DirectMap } from '../calibration/direct-generator';
import type { Action, GameState, GeneratedTrip, Point } from './types';

/** Bounded actual-engine witness, NOT a difficulty simulation. Replayed with ordinary NPCs,
 * competitors and returns. No terrain/food patching; the result includes every accepted action.
 * Optional gross fraction is OFFLINE evidence only, never used by preparation. */
export function certifyApex(maps:readonly DirectMap[],trip?:GeneratedTrip,grossFraction=0){
  if(trip&&trip.version>=14)return certifyPlaytestApex(maps,trip,grossFraction);
  const levels=maps.map(m=>m.level),species=maps[0].species;
  if(species!=='bear'&&species!=='wolf')throw Error('Not an apex trip');
  const engine=createEngine({mouse:levels,snake:levels,[species]:levels});
  let state=engine.newGame(species,trip);const actions:Action[]=[];
  const finish=(status:'survived'|'uncertified')=>({status,state,actions,turns:actions.filter(a=>a.type!=='continue').length});
  for(let i=0;i<maps.length;i++){
    const level=levels[i],limit=8*level.width*level.height;
    for(let n=0;n<limit&&state.status==='playing';n++){
      // Reserve for subsequent direct crossings plus Sated homecoming. Not an inventory proof.
      const budget=HUNGER_SATED+levels.slice(i).reduce((sum,l)=>sum+l.width+l.height,0);
      const needFood=state.hunger!.reserve<budget||state.levelScore<foodValue(level)*grossFraction;
      const occupied=new Set([...state.competitors??[],...state.snakes].map(key));
      const queue=[{p:state.mouse,first:null as Action|null}],seen=new Set([key(state.mouse)]);
      let exit:Action|null=null,food:Action|null=null;
      const foodAt=new Set([...state.food,...state.prey??[]].map(key));
      // Match actual Bear corner/refuge reach, including landing food.
      const gathers=(p:Point)=>foodAt.has(key(p))||species==='bear'&&engine.grabTargets({...state,mouse:p}).length>0;
      for(let j=0;j<queue.length;j++){
        const current=queue[j],proxy:GameState={...state,mouse:current.p};
        const directions=species==='wolf'?[-1,0,1].flatMap(dx=>[-1,0,1].filter(dy=>dx||dy).map(dy=>({dx,dy}))):neighbors({x:0,y:0}).map(p=>({dx:p.x,dy:p.y}));
        for(const {dx,dy} of directions){
          const path=species==='wolf'?engine.wolfPath(proxy,dx,dy):engine.canMove(proxy,dx,dy)?[{x:current.p.x+dx,y:current.p.y+dy}]:null;
          if(!path||path.some(p=>occupied.has(key(p))))continue;
          const to=path.at(-1)!,first=current.first??{type:'move' as const,dx,dy};
          if(path.some(p=>tileAt(level,p)==='exit')){exit??=first;continue;}
          if(seen.has(key(to)))continue;
          if(path.some(gathers))food??=first;
          seen.add(key(to));queue.push({p:to,first});
        }
        if((!needFood&&exit)||(needFood&&food))break;
      }
      const action=needFood?food:exit;
      // A blocked route may clear, but this still spends reserve in the real engine.
      const next=engine.act(state,action??{type:'wait'});actions.push(action??{type:'wait'});state=next.state;
      if(!next.accepted||state.status==='caught'||state.status==='home-hungry')return finish('uncertified');
    }
    if(state.status==='playing')return finish('uncertified');
    if(i<maps.length-1){const next=engine.act(state,{type:'continue'});if(!next.accepted)return finish('uncertified');actions.push({type:'continue'});state=next.state;}
  }
  return finish(state.status==='won'?'survived':'uncertified');
}
