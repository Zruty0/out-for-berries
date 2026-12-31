import { foodPoints } from './food';
import { falconMoves,falconArc,falconCaptures,falconSheltered } from './falcon';
import { owlPassable } from './squirrel-predators';
import { captureProtected } from './thicket-effects';
import { key,same,tileAt } from './geometry';
import type { GameState,Level,Point,Prey } from './types';
export const FALCON_FOODS=['mouse','squirrel','rabbit','snake','owl'] as const;
export interface PlayerFlight extends Point { dx:number;dy:number;path:Point[];heading:Point;captures:string[];arc:Point[] }
export const falconAir=(level:Level,p:Point)=>owlPassable(level,p)||tileAt(level,p)==='exit';
export const falconLanding=falconAir; // A resting player Falcon hovers above an unoccupied tree.
export const falconEdible=(state:GameState,level:Level,p:Prey)=>FALCON_FOODS.some(k=>k===p.kind)&&!p.ambush&&!captureProtected(p,state.turn)&&!falconSheltered(level,{...p,species:p.kind});
export const canStop=(state:GameState)=>state.species==='falcon'&&state.status==='playing'&&state.flight?.steps===1;
const route=(from:Point,steps:readonly Point[])=>{let at=from;return steps.map(d=>at={x:at.x+d.x,y:at.y+d.y});};
/** Choices use current sight only. Concealed animals never remove a public flight control. */
export function playerFlights(state:GameState,level:Level,visible:ReadonlySet<string>):PlayerFlight[]{
 if(state.species!=='falcon'||state.status!=='playing')return [];
 const prey=(state.prey??[]).filter(p=>visible.has(key(p))&&falconEdible(state,level,p)).map(p=>({...p,species:p.kind}));
 const sheltered=new Set((state.prey??[]).filter(p=>visible.has(key(p))&&falconSheltered(level,{...p,species:p.kind})).map(key));
 const blocked=(p:Point)=>state.competitors?.some(a=>same(a,p))??false;
 const landing=(p:Point)=>falconLanding(level,p)&&!blocked(p)&&!(state.prey??[]).some(a=>same(a,p)&&!a.ambush&&!falconEdible(state,level,a));
 return falconMoves(state.flight?.heading??undefined,state.flight?.steps??0).filter(s=>s.length).flatMap(steps=>{
  const path=route(state.mouse,steps),end=path.at(-1)!,heading=steps.at(-1)!;
  if(!path.every(p=>falconAir(level,p)&&visible.has(key(p))&&!blocked(p))||!landing(end)||path.slice(0,-1).some(p=>tileAt(level,p)==='exit'))return [];
  if(path.length===2&&tileAt(level,end)!=='exit'&&!falconMoves(heading,2).filter(s=>s.length===1).some(s=>falconLanding(level,route(end,s)[0])))return [];
  const captures=falconCaptures(level,path,heading,prey),pathCapture=prey.some(p=>captures.includes(p.id)&&path.some(q=>same(p,q)));
  return [{...end,dx:end.x-state.mouse.x,dy:end.y-state.mouse.y,path,heading,captures,arc:pathCapture?[]:falconArc(end,heading).filter(p=>owlPassable(level,p)&&visible.has(key(p))&&!sheltered.has(key(p)))}];
 });
}
/** Commit captures before NPCs move; an interrupted path cannot retarget its arc. */
export function resolvePlayerFlight(state:GameState,level:Level,flight:PlayerFlight,visible:ReadonlySet<string>,seenPredators:ReadonlySet<string>):Point[]{
 const actual:Point[]=[];
 for(const p of flight.path){
  const hunter=state.snakes.find(a=>same(a,p));if(hunter&&!seenPredators.has(hunter.id))break;
  const prey=state.prey?.find(a=>same(a,p));
  if(same(p,flight.path.at(-1)!)&&prey&&!falconEdible(state,level,prey))break;
  actual.push(p);if(hunter)break;
 }
 while(actual.length&&(!falconLanding(level,actual.at(-1)!)||state.prey?.some(p=>same(p,actual.at(-1)!)&&!falconEdible(state,level,p)))&&!state.snakes.some(a=>same(a,actual.at(-1)!)))actual.pop();
 if(!actual.length){state.message='The flight is blocked. Your heading is unchanged.';return [];}
 let previous=state.mouse,heading=flight.heading;
 for(const p of actual){heading={x:p.x-previous.x,y:p.y-previous.y};if(p.x!==previous.x)state.facing=p.x<previous.x?'left':'right';previous=p;}
 state.mouse={...actual.at(-1)!};state.flight={heading,steps:actual.length as 1|2};
 if(state.snakes.some(a=>same(a,state.mouse))){state.status='caught';state.message='Caught in flight. Your earlier trails are safe.';return actual;}
 const eligible=(state.prey??[]).filter(p=>visible.has(key(p))&&falconEdible(state,level,p)).map(p=>({...p,species:p.kind}));
 const captures=falconCaptures(level,actual,heading,eligible).filter(id=>flight.captures.includes(id));
 for(const id of captures){const prey=state.prey!.find(p=>p.id===id)!;state.tally[prey.kind]=(state.tally[prey.kind]??0)+1;state.levelScore+=foodPoints(prey.kind,level);}
 state.prey=state.prey!.filter(p=>!captures.includes(p.id));
 state.message=captures.length?'Caught dinner on the wing.':'A flight through the woodland.';
 return actual;
}
