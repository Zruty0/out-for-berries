import { bearGrabbable } from './encounter-rules';
import { createEngine } from './engine';
import { hungerProfile,hungerLabel,nutrition } from './hunger';
import { foodPoints } from './food';
import { foodValue } from '../calibration/generator';
import { key,neighbors,passable,tileAt } from './geometry';
import type { DirectMap } from '../calibration/direct-generator';
import type { Action,GeneratedTrip,Point } from './types';

/** Finite actual-engine food/exit witness. Route search is a heuristic, not a visibility
 * certificate: ONLY the chosen real action's current Wolf path can be executed. */
export function certifyPlaytestApex(maps:readonly DirectMap[],trip:GeneratedTrip,grossFraction=0){
 const species=maps[0].species,levels=maps.map(m=>m.level),engine=createEngine({mouse:levels,snake:levels,[species]:levels});
 let state=engine.newGame(species,trip);const actions:Action[]=[];
 let hungryTurns=0,refills=0,minReserve=state.hunger!.reserve;
 const finish=(status:'survived'|'uncertified')=>({status,state,actions,turns:actions.filter(a=>a.type!=='continue').length,hungryTurns,refills,minReserve});
 for(let i=0;i<maps.length;i++){
  const level=levels[i],limit=8*(level.width+level.height);
  for(let n=0;n<limit&&state.status==='playing';n++){
   const profile=hungerProfile(state),reserve=state.hunger!.reserve;
   const occupied=new Set([...state.competitors??[],...state.snakes].map(key));
   const foods=new Map<string,number>(),small=new Map<string,number>(),grab=engine.grabPlanner(state);
   // Landing can collect a plant AND a large prey, but adjacent Grab only takes the small item.
   for(const f of [...state.food,...(state.prey??[]).filter(p=>!p.climbed)]){
    const value=nutrition(state,f.kind,foodPoints(f.kind,level)),k=key(f);foods.set(k,(foods.get(k)??0)+value);
    if(bearGrabbable(f.kind))small.set(k,(small.get(k)??0)+value);
   }
   const intake=(p:Point)=>(foods.get(key(p))??0)+(species==='bear'?grab(p).reduce((sum,q)=>sum+(small.get(key(q))??0),0):0);
   const queue=[{p:state.mouse,first:null as Action|null,steps:0}],seen=new Set([key(state.mouse)]);
   let exit:{action:Action;steps:number}|undefined;
   const meals:{action:Action;steps:number;amount:number;p:Point}[]=[];
   for(let j=0;j<queue.length;j++){
    const current=queue[j];
    for(const d of neighbors({x:0,y:0})){
     const dx=d.x,dy=d.y,to={x:current.p.x+dx,y:current.p.y+dy};
     if(!passable(level,to)||occupied.has(key(to)))continue;
     // Future nodes are single-cell geometric estimates. Never reuse their sight for a real action.
     const path=current.first?[to]:species==='wolf'?engine.wolfPath(state,dx,dy):engine.canMove(state,dx,dy)?[to]:null;
     if(!path||path.some(p=>occupied.has(key(p))))continue;
     const end=path.at(-1)!,first=current.first??{type:'move' as const,dx,dy},steps=current.steps+1;
     if(path.some(p=>tileAt(level,p)==='exit')){exit??={action:first,steps};continue;}
     if(seen.has(key(end)))continue;
     const amount=path.reduce((sum,p)=>sum+intake(p),0);if(amount)meals.push({action:first,steps,amount,p:end});
     seen.add(key(end));queue.push({p:end,first,steps});
    }
   }
   const final=i===maps.length-1;
   // Intermediate crossings retain a modest food-search reserve; final homecoming must be Sated.
   const exitNeed=exit?Math.min(profile.capacity-profile.drain*2,exit.steps*profile.drain+(final?profile.sated:Math.min(profile.sated,40+profile.drain*8))):Infinity;
   const wantsFraction=state.levelScore<foodValue(level)*grossFraction;
   const headingHome=!!exit&&!wantsFraction&&reserve>=exitNeed;
   // Prefer nutrition per travel cost, not high SCORE values. All failures remain uncertified.
   meals.sort((a,b)=>b.amount/(b.steps+2)-a.amount/(a.steps+2)||a.steps-b.steps);
   // A reachable meal this turn is certain; a moving animal farther away is only an estimate.
   const food=meals.find(m=>m.steps===1&&m.steps*profile.drain<reserve+m.amount)
     ??meals.find(m=>m.steps*profile.drain<reserve+m.amount);
   const action=headingHome?exit!.action:food?.action??exit?.action??{type:'wait'};
   if(hungerLabel(state)==='Hungry')hungryTurns++;
   const before=state.levelScore,next=engine.act(state,action);actions.push(action);state=next.state;
   if(state.levelScore>before)refills++;minReserve=Math.min(minReserve,state.hunger!.reserve);
   if(!next.accepted||state.status==='caught'||state.status==='home-hungry')return finish('uncertified');
  }
  if(state.status==='playing')return finish('uncertified');
  if(i<maps.length-1){const next=engine.act(state,{type:'continue'});if(!next.accepted)return finish('uncertified');actions.push({type:'continue'});state=next.state;}
 }
 return finish(state.status==='won'&&hungerLabel(state)==='Sated'?'survived':'uncertified');
}
