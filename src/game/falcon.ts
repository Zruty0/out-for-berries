import { encounterState, sheltered, removeQuarry } from './competitors';
import { predatorEats } from './encounter-rules';
import { queuePreyReturn } from './prey-return';
import { key, same, squareDistance, tileAt } from './geometry';
import { owlPassable } from './squirrel-predators';
import type { GameState, Level, Point, Snake, Species, Prey } from './types';
import type { SnakePlan } from './engine';
const DIRECTIONS:readonly Point[]=[{x:0,y:-1},{x:1,y:-1},{x:1,y:0},{x:1,y:1},{x:0,y:1},{x:-1,y:1},{x:-1,y:0},{x:-1,y:-1}];
const at=(i:number):Point=>DIRECTIONS[(i+8)%8];
const index=(heading:Point):number=>DIRECTIONS.findIndex(d=>same(d,heading));
/** Relative step sequences; [] is a legal stop, not a free turn or reversal. */
export function falconMoves(heading?:Point, previousSteps=0):Point[][]{
  if(!heading||previousSteps===0)return [0,2,4,6].map(i=>[at(i)]);
  const i=index(heading);
  const moves=i%2===0?[[at(i)],[at(i),at(i)],[at(i-1)],[at(i+1)]]
    :[[at(i)],[at(i),at(i-1)],[at(i),at(i+1)],[at(i-1)],[at(i+1)]];
  return previousSteps===1?[...moves,[]]:moves;
}
export function falconArc(destination:Point,heading:Point):Point[]{
  const i=index(heading);return [i,i-1,i+1].map(n=>({x:destination.x+at(n).x,y:destination.y+at(n).y}));
}
export interface FalconPrey extends Point { id:string; species:Species | Prey['kind']; climbed?:boolean }
export const falconSheltered=(level:Level,p:Point&{species?:string;climbed?:boolean}):boolean=>tileAt(level,p)==='tree'&&(p.species==='owl'||p.species==='squirrel'&&!!p.climbed);
/** Transit/landing takes precedence. The arc is destination-only and selects at most one. */
export function falconCaptures(level:Level,path:readonly Point[],heading:Point,prey:readonly FalconPrey[]):string[]{
  if(!path.length)return [];
  const edible=prey.filter(p=>!falconSheltered(level,p));
  const caught:string[]=[];
  for(const p of path){const victim=edible.find(v=>same(v,p)&&!caught.includes(v.id));if(victim)caught.push(victim.id);}
  if(caught.length)return caught;
  for(const p of falconArc(path.at(-1)!,heading)){const victim=edible.find(v=>same(v,p));if(victim)return [victim.id];}
  return [];
}
export function falconSees(state:GameState,animal:Snake,level:Level):boolean{
  return !falconSheltered(level,{...state.mouse,species:state.species,climbed:state.climbed})&&(!state.hidden||!(state.species==='snake'&&squareDistance(animal,state.mouse)>=3)&&!!animal.lastSeen&&same(animal.lastSeen,state.mouse))&&squareDistance(animal,state.mouse)<=4;
}
function route(from:Point,steps:readonly Point[]):Point[]{
  let p=from;return steps.map(d=>{p={x:p.x+d.x,y:p.y+d.y};return p;});
}
function preyForFalcon(state:GameState):FalconPrey[]{
  return [{...state.mouse,id:'player',species:state.species??'mouse',climbed:state.climbed},...(state.prey??[]).filter(p=>!p.ambush).map(p=>({...p,species:p.kind})),
    ...(state.competitors??[]).filter(p=>predatorEats('falcon',p.kind)&&!p.ambush).map(p=>({...p,species:p.kind}))];
}
function competitorBlocks(state:GameState,level:Level):Point[]{
  return (state.competitors??[]).filter(p=>!predatorEats('falcon',p.kind)||sheltered(level,p,'falcon'));
}
export function planFalcons(state:GameState,level:Level,onlyId?:string,ignorePlayerId?:string,avoidHeading?:Point):SnakePlan[]{
  const animals=structuredClone(state.snakes),plans:SnakePlan[]=[];
  const landing=(p:Point)=>owlPassable(level,p)&&tileAt(level,p)!=='tree'&&!(state.prey??[]).some(q=>q.ambush&&same(q,p));
  for(const animal of animals.filter(p=>!onlyId||p.id===onlyId)){
    const def=level.snakes.find(p=>p.id===animal.id)!,seesMouse=animal.id!==ignorePlayerId&&falconSees(state,animal,level);
    const visible=preyForFalcon(state).filter(p=>squareDistance(animal,p)<=4&&!falconSheltered(level,p)&&(p.id!=='player'||seesMouse));
    const fallback=(animal.id===ignorePlayerId?null:animal.lastSeen)??def.patrol[animal.patrolIndex];
    const blocked=new Set([...animals.filter(p=>p.id!==animal.id),...competitorBlocks(state,level)].map(key)),previousSteps=animal.flightSteps??0;
    const choices=falconMoves(animal.heading,previousSteps).map(steps=>({steps,path:route(animal,steps)})).filter(c=>{
      if(!c.path.length)return true;
      if(!c.path.every(p=>owlPassable(level,p)&&!blocked.has(key(p)))||!landing(c.path.at(-1)!))return false;
      // Two steps cannot end in a boundary dead end: stopping is not available next turn.
      return c.path.length!==2||falconMoves(c.steps.at(-1),2).filter(s=>s.length===1).some(s=>landing(route(c.path.at(-1)!,s)[0]));
    }).map(c=>{
      const end=c.path.at(-1)??animal,heading=c.steps.at(-1)??animal.heading??{x:0,y:-1};
      const range=(p:Point)=>Math.hypot(end.x-p.x,end.y-p.y);
      const caught=falconCaptures(level,c.path,heading,visible);
      const candidates=caught.length?visible.filter(p=>caught.includes(p.id)):visible;
      const target=candidates.length?candidates.reduce((a,b)=>range(a)<=range(b)?a:b):fallback;
      let cost=caught.length?-1000*caught.length+range(target)/100:range(target)+(c.path.length?0:.25);
      if(animal.reset&&previousSteps===1)cost=c.path.length?1000:0;
      else if((animal.flyOn??0)>0||animal.reset){
        const n=!animal.heading||!c.steps.length?0:Math.abs(index(c.steps.at(-1)!)-index(animal.heading))%8;
        cost=!c.path.length?1000:Math.min(n,8-n)*100+(animal.reset?c.path.length:-c.path.length);
      }
      return {...c,heading,target,cost};
    });
    if(animal.id===ignorePlayerId&&avoidHeading){
      const alternatives=choices.filter(c=>c.steps.length&&!same(c.steps[0],avoidHeading));
      if(alternatives.length)choices.splice(0,choices.length,...alternatives);
    }
    choices.sort((a,b)=>a.cost-b.cost);
    const choice=choices[0],path=choice?.path??[],heading=choice?.heading??animal.heading??{x:0,y:-1};
    const target=choice?.target??fallback,to=path.at(-1)??null,stopping=!!choice&&!path.length;
    const playerSafe=(p:Point)=>state.species==='owl'&&tileAt(level,p)==='tree'||state.species==='squirrel'&&!!state.climbed&&same(p,state.mouse);
    const danger=path.filter(p=>!playerSafe(p));
    const arc=to?falconArc(to,heading).filter(p=>owlPassable(level,p)&&!playerSafe(p)):[];
    plans.push({id:animal.id,kind:'falcon',...(encounterState(state)?{mealIds:preyForFalcon(state).map(p=>p.id)}:{}),from:{x:animal.x,y:animal.y},to,target:{x:target.x,y:target.y},
      targetSeen:visible.some(p=>same(p,target)),seesMouse,resting:!to,spotting:false,path,danger,arc,heading,braking:stopping});
    if(to){animal.x=to.x;animal.y=to.y;}
  }
  return plans;
}
/** Player capture is fail-closed without the engine's pre-action visibility snapshot. */
export function moveFalcons(state:GameState,level:Level,plans:SnakePlan[],seenPredators:ReadonlySet<string>=new Set()):void{
  for(const animal of state.snakes){
    const plan=plans.find(p=>p.id===animal.id);if(!plan)continue;
    const heading=plan.heading!,path:Point[]=[];
    if(plan.braking){animal.flightSteps=0;animal.reset=false;animal.lastSeen=null;animal.alert=plan.seesMouse;continue;}
    if(!plan.to)continue; // Collision-forced hold is not a voluntary stop after a two-step move.
    const flyingOn=(animal.flyOn??0)>0;
    if(!flyingOn&&!animal.reset&&plan.targetSeen)animal.lastSeen={...plan.target};
    const blocked=new Set([...state.snakes.filter(s=>s.id!==animal.id),...competitorBlocks(state,level)].map(key));
    const canCatch=seenPredators.has(animal.id);
    for(const p of plan.path??[]){
      if(blocked.has(key(p)))break;
      if(!canCatch&&same(p,state.mouse)&&!falconSheltered(level,{...state.mouse,species:state.species,climbed:state.climbed})){
        state.message='A falcon stops short.'; break;
      }
      path.push(p);
    }
    // A cancelled pass may not leave the falcon perched on a transit tree.
    while(path.length&&(tileAt(level,path.at(-1)!)==='tree'||(state.prey??[]).some(p=>p.ambush&&same(p,path.at(-1)!))))path.pop();
    let actualHeading=animal.heading??heading;
    for(const p of path){
      actualHeading={x:p.x-animal.x,y:p.y-animal.y};
      if(p.x!==animal.x)animal.facing=p.x<animal.x?'left':'right';animal.x=p.x;animal.y=p.y;
    }
    if(path.length){animal.flightSteps=path.length;animal.heading=actualHeading;}
    const potential=falconCaptures(level,path,actualHeading,preyForFalcon(state).filter(p=>!plan.mealIds||plan.mealIds.includes(p.id)));
    if(!canCatch&&potential.includes('player'))state.message="A falcon's attack stops short.";
    const caught=potential.filter(id=>id!=='player'||canCatch);
    for(const id of caught)if(id!=='player'){
      if(state.competitors?.some(p=>p.id===id))removeQuarry(state,{id,actor:'competitor'});
      else queuePreyReturn(state,id);
    }
    if(caught.includes('player')){
      state.status='caught';state.hidden=false;if(state.species==='squirrel')state.climbed=false;state.message='Caught by a falcon. Your earlier trails are safe.';return;
    }
    if(flyingOn&&path.length){animal.flyOn=(animal.flyOn??0)-1;if(!animal.flyOn){animal.reset=true;animal.lastSeen=null;}}
    else if(caught.length)animal.lastSeen=null;
    else if(animal.lastSeen){
      const ahead=(animal.lastSeen.x-animal.x)*actualHeading.x+(animal.lastSeen.y-animal.y)*actualHeading.y;
      if(ahead<=0){animal.lastSeen=null;animal.flyOn=2;}
    }else if(same(animal,plan.target)||squareDistance(animal,plan.target)<=1){
      const def=level.snakes.find(s=>s.id===animal.id)!;animal.patrolIndex=(animal.patrolIndex+1)%def.patrol.length;
    }
    animal.alert=falconSees(state,animal,level);
  }
}
