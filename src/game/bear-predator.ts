import { captureProtected } from './thicket-effects';
import { predatorEats } from './encounter-rules';
import { removeQuarry, sheltered } from './competitors';
import { key,passable,same,tileAt } from './geometry';
import type { GameState,Level,Point,Quarry } from './types';
import type { SnakePlan } from './engine';

function victims(state:GameState){
 return [
  ...(state.prey??[]).map(a=>({animal:a,ref:{id:a.id,actor:'prey' as const}})),
  ...(state.competitors??[]).map(a=>({animal:a,ref:{id:a.id,actor:'competitor' as const}})),
 ].filter(p=>predatorEats('bear',p.animal.kind));
}
/** Physical reach, not sight: rocks, exits, protected animals and other actors block the grab.
 * Both corner cells must be clear for a diagonal. No reaching beyond an intervening actor. */
export function bearReach(state:GameState,level:Level,id:string,to:Point,turn=state.turn):Point[]{
 const edible=new Set(victims(state).filter(p=>!sheltered(level,p.animal,'bear')&&!captureProtected(p.animal,turn)).map(p=>p.animal.id));
 const blocked=new Set([...state.snakes.filter(p=>p.id!==id),...state.competitors??[],...state.prey??[],...state.beetles].filter(p=>!edible.has(p.id)).map(key));
 const legal=(p:Point)=>passable(level,p)&&tileAt(level,p)!=='exit'&&!blocked.has(key(p));
 return [-1,0,1].flatMap(dx=>[-1,0,1].filter(dy=>dx||dy).map(dy=>({x:to.x+dx,y:to.y+dy})))
  .filter(p=>legal(p)&&(p.x===to.x||p.y===to.y||legal({x:p.x,y:to.y})&&legal({x:to.x,y:p.y})));
}
export function planBearGrab(state:GameState,level:Level,plan:SnakePlan):SnakePlan{
 const hunter=state.snakes.find(p=>p.id===plan.id)!;
 if(!plan.to||plan.resting||plan.spotting||(hunter.fearUntil??0)>state.turn)return {...plan,danger:[],arc:[],mealIds:[]};
 return {...plan,danger:[plan.to],arc:bearReach(state,level,plan.id,plan.to),mealIds:victims(state).map(p=>p.animal.id)};
}
/** A Grab needs the actual committed landing. It can shrink for blockers, never acquire a new arc.
 * Predator Bear mauls its quarry (Rabbit/Deer/Moose); player/competitor food-Grab size rules are separate. */
export function resolveBearGrab(state:GameState,level:Level,plan:SnakePlan,seenPredators:ReadonlySet<string>):void{
 const hunter=state.snakes.find(p=>p.id===plan.id);
 if(!hunter||!plan.to||same(plan.from,hunter)||!same(plan.to,hunter)||!plan.arc?.length)return;
 const clear=new Set(bearReach(state,level,plan.id,hunter,state.turn-1).map(key));
 const reach=new Set(plan.arc.filter(p=>clear.has(key(p))).map(key));
 // Fix the whole meal set before removing anything: one meal cannot unblock another this turn.
 const meals:Quarry[]=victims(state).filter(p=>plan.mealIds?.includes(p.animal.id)&&reach.has(key(p.animal))
  &&!sheltered(level,p.animal,'bear')&&!captureProtected(p.animal,state.turn-1)).map(p=>p.ref);
 for(const ref of meals)removeQuarry(state,ref);
 if(predatorEats('bear',state.species??'mouse')&&reach.has(key(state.mouse))&&!captureProtected(state,state.turn-1)){
  if(!seenPredators.has(plan.id)){state.message="A bear's Grab stops short.";return;}
  state.status='caught';state.hidden=false;state.message='Caught by a bear’s Grab. Your earlier trails are safe.';
 }
}
