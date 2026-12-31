import { createEngine } from './engine';
import { falconMoves } from './falcon';
import { falconAir,falconLanding,falconEdible } from './player-falcon';
import { key,same,tileAt } from './geometry';
import type { Action,GameState,GeneratedTrip,Level,Point } from './types';
import type { DirectMap } from '../calibration/direct-generator';

/** Shortest terrain/momentum route; not a food/score simulation. Every real action is revalidated. */
export function falconEscapeRoute(state:GameState,level:Level):Action[]|null{
 type Node={p:Point;heading:Point|null;steps:number;parent:number;action:Action|null};
 const blocked=new Set([...state.competitors??[],...state.snakes].map(key));
 const sheltered=new Set((state.prey??[]).filter(p=>!falconEdible(state,level,p)).map(key));
 const encode=(p:Point,h:Point|null,n:number)=>key(p)+':'+(n?h?.x+','+h?.y+':'+n:'stop');
 const queue:Node[]=[{p:state.mouse,heading:state.flight!.heading,steps:state.flight!.steps,parent:-1,action:null}],seen=new Set([encode(state.mouse,state.flight!.heading,state.flight!.steps)]);
 for(let i=0;i<queue.length;i++){
  const current=queue[i];
  if(tileAt(level,current.p)==='exit'){
   const actions:Action[]=[];for(let n=i;queue[n].parent>=0;n=queue[n].parent)actions.push(queue[n].action!);return actions.reverse();
  }
  for(const steps of falconMoves(current.heading??undefined,current.steps)){
   let to=current.p;const path=steps.map(d=>to={x:to.x+d.x,y:to.y+d.y});
   if(path.length&&(!path.every(p=>falconAir(level,p)&&!blocked.has(key(p)))||!falconLanding(level,to)||sheltered.has(key(to))||path.slice(0,-1).some(p=>tileAt(level,p)==='exit')))continue;
   const heading=steps.at(-1)??null,n=steps.length;
   if(n===2&&tileAt(level,to)!=='exit'&&!falconMoves(heading!,2).filter(s=>s.length===1).some(s=>falconLanding(level,{x:to.x+s[0].x,y:to.y+s[0].y})))continue;
   const id=encode(to,heading,n);if(seen.has(id))continue;seen.add(id);
   queue.push({p:to,heading,steps:n,parent:i,action:n?{type:'fly',dx:to.x-current.p.x,dy:to.y-current.p.y}:{type:'stop'}});
  }
 }
 return null;
}
export function certifyFalcon(maps:readonly DirectMap[],trip:GeneratedTrip){
 const engine=createEngine(),actions:Action[]=[];let state=engine.newGame('falcon',trip);
 const result=(status:'survived'|'uncertified')=>({status,state,actions,turns:actions.filter(a=>a.type!=='continue').length});
 for(let i=0;i<maps.length;i++){
  let route:Action[]=[];const level=maps[i].level,limit=8*(level.width+level.height);
  for(let n=0;n<limit&&state.status==='playing';n++){
   if(!route.length)route=falconEscapeRoute(state,level)??[];
   let action=route[0]??{type:'wait'} as Action;
   const findChoice=(a:Action)=>a.type==='fly'?engine.flightChoices(state).find(p=>p.dx===a.dx&&p.dy===a.dy):undefined;
   let choice=findChoice(action);
   if(action.type==='fly'&&!choice){route=falconEscapeRoute(state,level)??[];action=route[0]??{type:'wait'};choice=findChoice(action);}
   const next=engine.act(state,action);if(!next.accepted)return result('uncertified');actions.push(action);state=next.state;
   if(choice&&!same(choice,state.mouse))route=[];else route.shift();
  }
  if(state.status==='playing'||state.status==='caught')return result('uncertified');
  if(i<maps.length-1){const next=engine.act(state,{type:'continue'});if(!next.accepted)return result('uncertified');actions.push({type:'continue'});state=next.state;}
 }
 return result(state.status==='won'?'survived':'uncertified');
}
