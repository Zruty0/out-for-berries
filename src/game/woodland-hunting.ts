import { distance, key, neighbors, passable, squareDistance, tileAt } from './geometry';
import type { GameState, Level, Point, Prey } from './types';
import type { PreyPlan, SnakePlan } from './engine';
export { falconSees, planFalcons, moveFalcons } from './falcon';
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
