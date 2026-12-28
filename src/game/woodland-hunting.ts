import { distance, key, neighbors, passable, same, squareDistance, tileAt } from './geometry';
import type { GameState, Level, Point, Prey, Snake } from './types';
import type { PreyPlan, SnakePlan } from './engine';
import { owlPassable } from './squirrel-predators';
type Sight=(level:Level,from:Point,to:Point)=>boolean;
export function huntPreySees(state:GameState,prey:Prey,level:Level,sight:Sight):boolean {
  if(state.species==='owl' && squareDistance(prey,state.mouse)<=1)return true;
  if(state.hidden)return false;
  if(prey.kind==='squirrel'&&prey.climbed)return squareDistance(prey,state.mouse)<=5;
  return squareDistance(prey,state.mouse)<=2 && sight(level,prey,state.mouse);
}
export function planHuntingPrey(state:GameState,level:Level,sight:Sight,predators:SnakePlan[]):PreyPlan[]{
  const animals=structuredClone(state.prey??[]), plans:PreyPlan[]=[];
  for(const [i,p] of animals.entries()){
    const from={x:p.x,y:p.y}, seesPlayer=huntPreySees(state,p,level,sight), path:Point[]=[];
    let climbed=p.climbed;
    if(p.kind==='squirrel'&&p.climbed){
      if(state.species==='owl'&&seesPlayer || squareDistance(p,state.mouse)>5)climbed=false;
    }else if(p.kind==='squirrel'&&tileAt(level,p)==='tree'&&(state.species==='fox'&&seesPlayer || !seesPlayer&&(state.turn+i)%7===0))climbed=true;
    else{
      const blocked=new Set([...animals.filter(a=>a.id!==p.id),...state.snakes,...predators.flatMap(a=>a.to?[a.to]:[]),...level.exits,state.mouse].map(key));
      const moves=state.species==='owl'&&(state.turn+1)%4===0?2:1;
      for(let n=0;n<moves;n++){
        const options=neighbors(p).filter(q=>passable(level,q)&&!blocked.has(key(q)));
        if(!options.length)break;
        if(seesPlayer)options.sort((a,b)=>distance(b,state.mouse)-distance(a,state.mouse));
        const to=seesPlayer?options[0]:options[(state.turn+i+n)%options.length];
        if(seesPlayer&&distance(to,state.mouse)<=distance(p,state.mouse))break;
        path.push(to);p.x=to.x;p.y=to.y;
      }
    }
    plans.push({id:p.id,kind:p.kind,from,to:path.at(-1)??null,path,seesPlayer,resting:!path.length,...(p.kind==='squirrel'?{climbed}: {})});
  }
  return plans;
}
const vector=(from:Point,to:Point):Point=>Math.abs(to.x-from.x)>Math.abs(to.y-from.y)?{x:Math.sign(to.x-from.x)||1,y:0}:{x:0,y:Math.sign(to.y-from.y)||-1};
export function falconSees(state:GameState,animal:Snake,level:Level):boolean {
  return tileAt(level,state.mouse)!=='tree'&&squareDistance(animal,state.mouse)<=4;
}
export function planFalcons(state:GameState,level:Level):SnakePlan[]{
  const animals=structuredClone(state.snakes),plans:SnakePlan[]=[];
  for(const animal of animals){
    const def=level.snakes.find(p=>p.id===animal.id)!,seesMouse=falconSees(state,animal,level);
    const target=animal.lastSeen??(seesMouse?state.mouse:def.patrol[animal.patrolIndex]);
    const heading=animal.heading??vector(animal,target),flyOn=animal.flyOn??0;
    const desired=flyOn || animal.lastSeen ? heading : vector(animal,target);
    const braking=!!animal.reset||(!same(heading,desired)&&!animal.braked);
    const path:Point[]=[],danger=new Map<string,Point>();
    if(!braking){
      const blocked=new Set(animals.filter(p=>p.id!==animal.id).map(key));
      let p:Point={x:animal.x,y:animal.y};
      const fan=(at:Point)=>{for(const side of [-1,0,1]){
        const q={x:at.x+desired.x+desired.y*side,y:at.y+desired.y-desired.x*side};
        if(owlPassable(level,q)&&tileAt(level,q)!=='tree')danger.set(key(q),q);
      }};
      fan(p);
      for(let n=0;n<3;n++){
        const q={x:p.x+desired.x,y:p.y+desired.y};
        if(!owlPassable(level,q)||blocked.has(key(q)))break;
        path.push(q);if(tileAt(level,q)!=='tree')danger.set(key(q),q);fan(q);p=q;
      }
      // May pass over a tree, but never perch there or share the owl's refuge.
      while(path.length&&tileAt(level,path.at(-1)!)==='tree')path.pop();
      danger.clear(); fan({x:animal.x,y:animal.y});
      for (const p of path) { if (tileAt(level,p)!=='tree') danger.set(key(p),p); fan(p); }
    }
    const to=path.at(-1)??null;
    plans.push({id:animal.id,kind:'falcon',from:{x:animal.x,y:animal.y},to,target:{...target},seesMouse,resting:braking,spotting:false,
      path,danger:[...danger.values()],heading:desired,braking});
    if(to){animal.x=to.x;animal.y=to.y;}
  }
  return plans;
}
export function moveFalcons(state:GameState,level:Level,plans:SnakePlan[]):void{
  for(const animal of state.snakes){
    const plan=plans.find(p=>p.id===animal.id)!,heading=plan.heading!;
    if(plan.braking){animal.braked=true;animal.reset=false;animal.alert=plan.seesMouse;continue;}
    animal.braked=false;animal.heading={...heading};
    const flyingOn=(animal.flyOn??0)>0;
    if(!flyingOn&&!animal.lastSeen&&plan.seesMouse)animal.lastSeen={...plan.target};
    const blocked=new Set(state.snakes.filter(s=>s.id!==animal.id).map(key));
    for(const p of plan.path??[]){if(blocked.has(key(p)))break;
      if(p.x!==animal.x)animal.facing=p.x<animal.x?'left':'right';animal.x=p.x;animal.y=p.y;
    }
    if(tileAt(level,state.mouse)!=='tree' && plan.danger?.some(p=>same(p,state.mouse))){
      state.status='caught';state.hidden=false;state.message='Caught by a falcon. Your earlier trails are safe.';return;
    }
    if(flyingOn){animal.flyOn=(animal.flyOn??0)-1;if(!animal.flyOn){animal.reset=true;animal.lastSeen=null;}}
    else if(animal.lastSeen){
      const ahead=(animal.lastSeen.x-animal.x)*heading.x+(animal.lastSeen.y-animal.y)*heading.y;
      if(ahead<=0||!plan.to){animal.lastSeen=null;animal.flyOn=2;}
    }else{
      const ahead=(plan.target.x-animal.x)*heading.x+(plan.target.y-animal.y)*heading.y;
      if(ahead<=0||!plan.to){const def=level.snakes.find(s=>s.id===animal.id)!;animal.patrolIndex=(animal.patrolIndex+1)%def.patrol.length;}
    }
    animal.alert=falconSees(state,animal,level);
  }
}
