import { npcTurn } from './npc-cadence';
import { captureProtected, curled, unroll } from './thicket-effects';
import { bearGrabbable, NPC_DIETS, predatorEats } from './encounter-rules';
import { queueFoodReturn } from './food-return';
import { npcKind } from './predator-kind';
import { interiorRock } from './rock-rules';
import { finishAmbush, planAmbush, type AmbushPlan } from './snake-ambush';
import { distance, key, neighbors, passable, same, squareDistance, tileAt } from './geometry';
import { owlPassable } from './squirrel-predators';
import type { Competitor, FoodKind, GameState, Level, Point, Quarry } from './types';
export type Sight=(level:Level,from:Point,to:Point,throughRocks?:boolean)=>boolean;
export interface CompetitorPlan {
  id:string; kind:Competitor['kind']; from:Point; to:Point|null; path:Point[];
  climbed?:boolean; boundRest?:boolean; vaultRest?:number; ambush?:AmbushPlan;
  unrollId?:string;
  meals:string[]; foodTarget?:string; roamTarget?:Point|null;
}
export const encounterState=(state:GameState):boolean=>state.competitors!==undefined;
export const competitorPassable=(level:Level,p:Point,kind:Competitor['kind']):boolean=>tileAt(level,p)!=='exit'
  &&(kind==='owl'?owlPassable(level,p):passable(level,p)||kind==='bobcat'&&interiorRock(level,p));
export function sheltered(level:Level,victim:Point&{kind:string;climbed?:boolean;ambush?:unknown;curlUntil?:number;captureAfter?:number},hunter:string):boolean {
  return !!victim.ambush || !!victim.curlUntil&&hunter!=='badger'&&hunter!=='fox' || victim.kind==='squirrel'&&!!victim.climbed&&hunter!=='owl'
    || victim.kind==='owl'&&tileAt(level,victim)==='tree'&&hunter==='falcon'
    || victim.kind==='bobcat'&&interiorRock(level,victim)&&hunter==='wolf';
}
export function npcSees(level:Level,from:Point&{kind:string;climbed?:boolean},to:Point,sight:Sight):boolean {
  const high=from.kind==='owl'||from.kind==='falcon'||from.kind==='squirrel'&&from.climbed;
  return squareDistance(from,to)<=(from.kind==='squirrel'&&from.climbed?5:high?4:3)&&(high||sight(level,from,to,from.kind==='bear'||from.kind==='deer'||from.kind==='moose'||from.kind==='bobcat'&&interiorRock(level,from)));
}
/** Food animals perceive local edible threats independently of the player's fog. */
export function foodThreat(state:GameState,level:Level,prey:Point&{kind:string;climbed?:boolean},sight:Sight){
  if(!encounterState(state)||prey.kind==='beetle')return undefined;
  const hunters=[...(state.competitors??[]).filter(p=>NPC_DIETS[p.kind].includes(prey.kind as FoodKind)),
    ...state.snakes.filter(p=>predatorEats(npcKind(state,level,p.id),prey.kind)).map(p=>({...p,kind:npcKind(state,level,p.id)}))];
  return hunters.filter(p=>!p.ambush
    &&!(p.kind==='bobcat'&&interiorRock(level,p)&&['mouse','squirrel','rabbit'].includes(prey.kind))
    &&squareDistance(prey,p)<=(prey.kind==='squirrel'&&prey.climbed?5:2)
    &&(prey.kind==='squirrel'&&prey.climbed||sight(level,prey,p))).sort((a,b)=>distance(prey,a)-distance(prey,b))[0];
}
export function quarryActor(state:GameState,q:Quarry){
  return q.actor==='competitor'?state.competitors?.find(p=>p.id===q.id):q.actor==='predator'?state.snakes.find(p=>p.id===q.id):state.prey?.find(p=>p.id===q.id);
}
export function removeQuarry(state:GameState,q:Quarry):boolean {
  if(!quarryActor(state,q))return false;
  if(q.actor==='prey')return queueFoodReturn(state,q.id);
  if(q.actor==='competitor'){
    state.competitors=state.competitors!.filter(p=>p.id!==q.id);(state.removedCompetitors??=[]).push(q.id);
  }else{state.snakes=state.snakes.filter(p=>p.id!==q.id);(state.removedPredators??=[]).push(q.id);}
  return true;
}
export function predatorQuarry(state:GameState,level:Level,id:string,sight:Sight):({ref:Quarry;animal:Point&import('./types').AnimalEffects;kind:string;climbed?:boolean})[]{
  const hunter=state.snakes.find(p=>p.id===id)!,kind=npcKind(state,level,id);
  return [
    ...(state.competitors??[]).map(p=>({ref:{id:p.id,actor:'competitor' as const},animal:p,kind:p.kind,climbed:p.climbed})),
    ...(state.prey??[]).map(p=>({ref:{id:p.id,actor:'prey' as const},animal:p,kind:p.kind,climbed:p.climbed})),
    ...(state.species==='rabbit'&&kind==='wolf'?state.snakes.filter(p=>npcKind(state,level,p.id)==='fox').map(p=>({ref:{id:p.id,actor:'predator' as const},animal:p,kind:'fox',climbed:undefined})):[]),
  ].filter(p=>predatorEats(kind,p.kind)&&!sheltered(level,{...p.animal,kind:p.kind,climbed:p.climbed},kind)
    &&(kind==='owl'||kind==='falcon'?squareDistance(hunter,p.animal)<=4
      :kind==='fox'&&hunter.lastSeen!==null&&distance(hunter,p.animal)<=2
        ||(kind==='raccoon'||kind==='bear'?squareDistance(hunter,p.animal)<=3:distance(hunter,p.animal)<=4)&&sight(level,hunter,p.animal,kind==='bear')));

}
const around=(p:Point,kind:string):Point[]=>kind==='bear'?[-1,0,1].flatMap(dx=>[-1,0,1].filter(dy=>dx||dy).map(dy=>({x:p.x+dx,y:p.y+dy}))):neighbors(p);
const grabClear=(from:Point,to:Point,legal:(p:Point)=>boolean)=>legal(to)&&(from.x===to.x||from.y===to.y||legal({x:to.x,y:from.y})&&legal({x:from.x,y:to.y}));
function step(level:Level,from:Point,target:Point,kind:Competitor['kind'],blocked:Set<string>):Point|null{
  const queue=[{p:from,first:null as Point|null}],seen=new Set([key(from)]);
  for(let i=0;i<queue.length;i++)for(const p of neighbors(queue[i].p)){
    if(seen.has(key(p))||blocked.has(key(p))||!competitorPassable(level,p,kind))continue;
    const first=queue[i].first??p;if(same(p,target))return first;
    seen.add(key(p));queue.push({p,first});
  }return null;
}
/** Local sight, ordinary roaming, explicit species traits. The harmless player is only an obstacle. */
export function planCompetitors(state:GameState,level:Level,sight:Sight,reservations:Point[]=[],legacyBearGrab=false):CompetitorPlan[]{
  if(state.status!=='playing')return [];
  const animals=structuredClone(state.competitors??[]),plans:CompetitorPlan[]=[],claimed=new Set<string>();
  const foods=[...state.food,...state.beetles.map(p=>({...p,kind:'beetle' as const})),...state.prey??[]];
  for(const [index,a] of animals.entries()){
    const from={x:a.x,y:a.y},kind=a.kind,distracted=state.distracted?.actor==='competitor'&&state.distracted.id===a.id;
    const foodsHere=foods.filter(p=>NPC_DIETS[kind].includes(p.kind as FoodKind)&&!claimed.has(p.id)
      &&!sheltered(level,p,kind)&&npcSees(level,a,p,sight));
    const threats=state.snakes.filter(p=>predatorEats(npcKind(state,level,p.id),kind)&&!p.ambush&&npcSees(level,a,p,sight));
    const threat=threats.sort((p,q)=>distance(a,p)-distance(a,q))[0];
    const blocked=new Set([state.mouse,...state.snakes,...animals.filter(p=>p.id!==a.id),...[...state.prey??[],...state.beetles].filter(p=>!foodsHere.some(f=>f.id===p.id)),...reservations].map(key));
    const legal=(p:Point)=>competitorPassable(level,p,kind)&&!blocked.has(key(p));
    const options=neighbors(a).filter(legal),path:Point[]=[];
    let foodTarget:string|undefined;
    let climbed=a.climbed,boundRest=false,vaultRest=Math.max(0,(a.vaultRest??0)-1),roamTarget=a.roamTarget;
    const ambush=kind==='snake'?planAmbush(state,level,a,foodsHere.filter(p=>p.kind==='mouse'),true):null;
    const resting=kind==='snake'&&(npcTurn(state)+1)%2===0||['owl','raccoon'].includes(kind)&&(npcTurn(state)+1)%4===0;
    if(kind==='squirrel'&&a.climbed){if(!threat||threats.some(p=>npcKind(state,level,p.id)==='owl')||distracted)climbed=false;}
    else if(kind==='squirrel'&&threat&&tileAt(level,a)==='tree'&&!threats.some(p=>npcKind(state,level,p.id)==='owl'))climbed=true;
    else if(ambush){if(ambush.action==='strike'&&legal(ambush.target!))path.push(ambush.target!);}
    else if(!resting){
      if(threat){
        const routes=options.map(p=>[p]);
        if(kind==='rabbit'&&!a.boundRest)for(const p of options){const end={x:p.x*2-a.x,y:p.y*2-a.y};if(legal(end)&&tileAt(level,p)!=='tree'&&tileAt(level,end)!=='tree')routes.push([p,end]);}
        if(kind==='deer'&&!a.vaultRest)for(const over of neighbors(a)){
          const end={x:over.x*2-a.x,y:over.y*2-a.y};
          if(interiorRock(level,over)&&![state.mouse,...state.snakes,...animals,...state.prey??[]].some(p=>same(p,over))&&legal(end))routes.push([end]);
        }
        routes.sort((p,q)=>distance(q.at(-1)!,threat)-distance(p.at(-1)!,threat));
        if(routes.length&&distance(routes[0].at(-1)!,threat)>distance(a,threat))path.push(...routes[0]);
      }else{
        const targets=foodsHere.sort((p,q)=>distance(a,p)-distance(a,q));
        let to:Point|null=null;
        for(const target of targets){to=step(level,a,target,kind,blocked);if(to){foodTarget=target.id;break;}}
        if(!to){
          if(roamTarget&&!same(a,roamTarget))to=step(level,a,roamTarget,kind,blocked);
          if(!to){
            const candidates:Point[]=[];
            for(let y=Math.max(1,a.y-6);y<Math.min(level.height-1,a.y+7);y++)for(let x=Math.max(1,a.x-6);x<Math.min(level.width-1,a.x+7);x++){
              const p={x,y};if(distance(a,p)>=4&&legal(p))candidates.push(p);
            }
            candidates.sort((p,q)=>(a.roamRecent??[]).filter(r=>same(r,p)).length-(a.roamRecent??[]).filter(r=>same(r,q)).length);
            for(let n=0;n<candidates.length;n++){const p=candidates[(n+npcTurn(state)+index*17)%candidates.length];to=step(level,a,p,kind,blocked);if(to){roamTarget=p;break;}}
          }
        }
        if(to)path.push(to);
      }
      // A free feint changes the first direction only when a legal alternate exists.
      if(distracted&&options.length){
        const old=path[0],alternative=options.find(p=>!old||!same(p,old));
        if(alternative){path.splice(0,path.length,alternative);roamTarget=null;foodTarget=undefined;}
      }
    }
    if(kind==='rabbit')boundRest=path.length===2;
    if(kind==='deer'&&path.length&&distance(a,path[0])===2)vaultRest=3;
    const end=path.at(-1),reach=end?[...path,...(kind==='raccoon'||kind==='bear'?around(end,kind).filter(p=>grabClear(end,p,legal)):[])]:[];
    const meals=foodsHere.filter(p=>reach.some(q=>same(q,p))&&(kind!=='bear'||legacyBearGrab||bearGrabbable(p.kind)||path.some(q=>same(q,p)))).map(p=>p.id);for(const id of meals)claimed.add(id);
    plans.push({id:a.id,kind,from,to:end??null,path,meals,foodTarget,roamTarget,
      ...(kind==='squirrel'?{climbed}:kind==='rabbit'?{boundRest}:kind==='deer'?{vaultRest}:{}),...(ambush?{ambush}:{})});
    if(end)Object.assign(a,end);
  }return plans;
}
export function moveCompetitors(state:GameState,level:Level,plans:CompetitorPlan[],legacyBearGrab=false):void {
  for(const plan of plans){
    const a=state.competitors?.find(p=>p.id===plan.id);if(!a||(a.stunUntil??0)>=state.turn||curled(a,state.turn-1))continue;
    if(plan.unrollId){const prey=state.prey?.find(p=>p.id===plan.unrollId);if(prey&&curled(prey,state.turn-1)&&distance(a,prey)===1)unroll(prey,state.turn-1);continue;}
    let moved=false;
    const targetStillPresent=!plan.foodTarget||[...state.food,...state.prey??[],...state.beetles].some(p=>p.id===plan.foodTarget);
    for(const to of targetStillPresent?plan.path:[]){
      if([state.mouse,...state.snakes,...state.competitors!.filter(p=>p.id!==a.id)].some(p=>same(p,to)))break;
      const prey=state.prey?.find(p=>same(p,to)),beetle=state.beetles.find(p=>same(p,to));
      if(prey&&(!plan.meals.includes(prey.id)||sheltered(level,prey,a.kind)||captureProtected(prey,state.turn-1))||beetle&&!plan.meals.includes(beetle.id))break;
      for(const id of plan.meals){const food=state.food.find(p=>p.id===id)??state.prey?.find(p=>p.id===id)??state.beetles.find(p=>p.id===id);if(food&&same(food,to))queueFoodReturn(state,id);}
      if(to.x!==a.x)a.facing=to.x<a.x?'left':'right';a.x=to.x;a.y=to.y;moved=true;
    }
    if(moved&&(a.kind==='raccoon'||a.kind==='bear'))for(const id of plan.meals){
      const food=state.food.find(p=>p.id===id)??state.prey?.find(p=>p.id===id)??state.beetles.find(p=>p.id===id);
      const legal=(p:Point)=>passable(level,p)&&![...state.snakes,...state.competitors!.filter(p=>p.id!==a.id),state.mouse].some(q=>same(q,p));
      if(food&&(a.kind!=='bear'||legacyBearGrab||bearGrabbable('kind'in food?food.kind:'beetle'))&&(a.kind==='bear'?squareDistance(food,a)===1:distance(food,a)===1)&&grabClear(a,food,legal)&&!('kind'in food&&sheltered(level,food,a.kind))&&!captureProtected('kind'in food&&level.food.some(p=>p.id===food.id)?{}:food as import('./types').AnimalEffects,state.turn-1))queueFoodReturn(state,id);
    }
    if(plan.climbed!==undefined)a.climbed=plan.climbed;
    if(plan.boundRest!==undefined)a.boundRest=plan.boundRest&&moved;
    if(plan.vaultRest!==undefined)a.vaultRest=plan.vaultRest===3&&!moved?0:plan.vaultRest;
    a.roamTarget=plan.roamTarget??null;if(moved)a.roamRecent=[...a.roamRecent??[],plan.from].slice(-12);
    finishAmbush(state,a,plan.ambush);
  }
}
