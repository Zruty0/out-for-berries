import { owlPassable } from './squirrel-predators';
import { npcTurn } from './npc-cadence';
import { foodThreat } from './competitors';
import { interiorRock, onRock } from './rock-rules';
import { planAmbush } from './snake-ambush';
import { distance, key, neighbors, passable, squareDistance, tileAt } from './geometry';
import type { GameState, Level, Point, Prey } from './types';
import type { PreyPlan, SnakePlan } from './engine';
export { falconSees, planFalcons, moveFalcons } from './falcon';
type Sight=(level:Level,from:Point,to:Point,throughRocks?:boolean)=>boolean;
export function huntPreySees(state:GameState,prey:Prey,level:Level,sight:Sight):boolean {
  if(onRock(state,level)&&['mouse','squirrel','rabbit'].includes(prey.kind))return false;
  if((state.species==='owl'||state.species==='falcon') && squareDistance(prey,state.mouse)<=1)return true;
  if(state.hidden)return false;
  if(prey.kind==='owl')return squareDistance(prey,state.mouse)<=4;
  if(prey.kind==='squirrel'&&prey.climbed)return squareDistance(prey,state.mouse)<=5;
  return squareDistance(prey,state.mouse)<=(prey.kind==='deer'||prey.kind==='moose'?3:2) && sight(level,prey,state.mouse,prey.kind==='deer'||prey.kind==='moose');
}
export function planHuntingPrey(state:GameState,level:Level,sight:Sight,predators:SnakePlan[],ignorePlayerId?:string,legacyWolf=false):PreyPlan[]{
  const animals:(Omit<Prey,'kind'>&{kind:Prey['kind']|'beetle'})[]=structuredClone(state.prey??[]).sort((a,b)=>Number(b.kind==='snake')-Number(a.kind==='snake'));
  animals.push(...state.beetles.map(p=>({...p,kind:'beetle' as const})));
  const plans:PreyPlan[]=[],claimed=new Set<string>();
  for(const [i,p] of animals.entries()){
    const from={x:p.x,y:p.y}, seesPlayer=p.kind!=='beetle'&&p.id!==ignorePlayerId&&huntPreySees(state,p as Prey,level,sight), path:Point[]=[];
    const otherThreat=foodThreat(state,level,p,sight),fleeTarget=otherThreat??(seesPlayer?state.mouse:undefined);
    // Wolf's sixth-turn rest is ADDITIONAL to a pending post-special recovery.
    // Consuming both together would let a repeatedly bounding Rabbit tie Wolf's speed.
    const pursuitRest=legacyWolf&&state.species==='wolf'&&(npcTurn(state)+1)%6===0;
    if(state.species==='wolf'&&(pursuitRest||p.kind==='rabbit'&&p.boundRest||p.kind==='deer'&&p.vaultRest===3)){
      plans.push({id:p.id,kind:p.kind,from,to:null,path:[],seesPlayer,resting:true,...(p.kind==='rabbit'?{boundRest:pursuitRest&&!!p.boundRest}:p.kind==='deer'?{vaultRest:pursuitRest&&p.vaultRest===3?3:Math.max(0,(p.vaultRest??0)-1)}:{})});continue;
    }
    if(p.kind==='owl'){
      // Compare Falcon positions at the SAME Owl location: the Owl's own flight is not an approach.
      const range2=(q:Point)=>(q.x-p.x)**2+(q.y-p.y)**2;
      const watching=state.species==='falcon',change=seesPlayer&&p.falconWatch?range2(state.mouse)-range2(p.falconWatch):0;
      const threat=otherThreat??(watching?(seesPlayer&&(squareDistance(p,state.mouse)<=2||change<0)?state.mouse:undefined):fleeTarget);
      const observing=watching&&seesPlayer&&!threat&&change===0;
      const blocked=new Set([...animals.filter(q=>q.id!==p.id),...state.snakes,...state.competitors??[],...predators.flatMap(q=>q.to?[q.to]:[]),...level.exits,state.mouse].map(key));
      const options=neighbors(p).filter(q=>owlPassable(level,q)&&!blocked.has(key(q)));
      if(!observing&&(npcTurn(state)+1)%4!==0&&!(threat&&tileAt(level,p)==='tree')){
        if(threat)options.sort((a,b)=>Number(tileAt(level,b)==='tree')-Number(tileAt(level,a)==='tree')||distance(b,threat)-distance(a,threat));
        const to=threat?options[0]:options[(npcTurn(state)+i)%options.length];
        if(to&&(!threat||tileAt(level,to)==='tree'||distance(to,threat)>distance(p,threat)))path.push(to);
      }
      plans.push({id:p.id,kind:p.kind,from,to:path[0]??null,path,seesPlayer,resting:!path.length,...(watching?{falconWatch:seesPlayer?{...state.mouse}:null,fleeing:!!threat,observing}:{})});if(path.length)Object.assign(p,path[0]);continue;
    }
    if(p.kind==='deer'){
      const blocked=new Set([...animals.filter(q=>q.id!==p.id),...state.snakes,...state.competitors??[],...predators.flatMap(q=>q.to?[q.to]:[]),...level.exits,state.mouse].map(key));
      const legal=(q:Point)=>passable(level,q)&&!blocked.has(key(q));
      const routes=neighbors(p).filter(legal).map(q=>[q]);
      if(fleeTarget&&!p.vaultRest)for(const over of neighbors(p)){
        const end={x:over.x*2-p.x,y:over.y*2-p.y};
        if(interiorRock(level,over)&&!blocked.has(key(over))&&legal(end))routes.push([end]);
      }
      if(fleeTarget)routes.sort((a,b)=>distance(b[0],fleeTarget)-distance(a[0],fleeTarget));
      const route=fleeTarget?routes[0]:routes[(npcTurn(state)+i)%routes.length];
      if(route&&(!fleeTarget||distance(route[0],fleeTarget)>distance(p,fleeTarget)))path.push(...route);
      const vaultRest=path.length&&distance(p,path[0])===2?3:Math.max(0,(p.vaultRest??0)-1);
      plans.push({id:p.id,kind:p.kind,from,to:path[0]??null,path,seesPlayer,resting:!path.length,vaultRest});
      if(path.length)Object.assign(p,path[0]);continue;
    }
    if(p.kind==='rabbit'){
      const blocked=new Set([...animals.filter(q=>q.id!==p.id),...state.snakes,...state.competitors??[],...predators.flatMap(q=>q.to?[q.to]:[]),...level.exits,state.mouse].map(key));
      const legal=(q:Point)=>passable(level,q)&&!blocked.has(key(q));
      const options=neighbors(p).filter(legal);
      let boundRest=false;
      if(fleeTarget&&!p.boundRest){
        const bounds=options.map(q=>[q,{x:q.x*2-p.x,y:q.y*2-p.y}]).filter(route=>route.every(q=>legal(q)&&tileAt(level,q)!=='tree')&&distance(route[1],fleeTarget)>distance(p,fleeTarget));
        bounds.sort((a,b)=>distance(b[1],fleeTarget)-distance(a[1],fleeTarget));
        if(bounds.length){path.push(...bounds[0]);boundRest=true;}
      }
      if(!path.length&&options.length){
        if(fleeTarget)options.sort((a,b)=>distance(b,fleeTarget)-distance(a,fleeTarget));
        const to=fleeTarget?options[0]:options[(npcTurn(state)+i)%options.length];
        if(!fleeTarget||distance(to,fleeTarget)>distance(p,fleeTarget))path.push(to);
      }
      plans.push({id:p.id,kind:p.kind,from,to:path.at(-1)??null,path,seesPlayer,resting:!path.length,boundRest});
      if(path.length)Object.assign(p,path.at(-1));continue;
    }
    if(p.kind==='snake'){
      const food=animals.filter(q=>q.kind==='mouse'&&!claimed.has(q.id)&&distance(p,q)<=4&&sight(level,p,q));
      const ambush=planAmbush(state,level,p,food,true);
      const blocked=new Set([...animals.filter(q=>q.id!==p.id),...state.snakes,...state.competitors??[],...predators.flatMap(q=>q.to?[q.to]:[]),...level.exits,state.mouse].map(key));
      let to:Point|null=null;
      if(ambush?.action==='strike'){
        if(![...animals.filter(q=>q.id!==p.id&&q.id!==ambush.victimId),...state.snakes,...state.competitors??[],...predators.flatMap(q=>q.to?[q.to]:[]),...level.exits,state.mouse].some(q=>key(q)===key(ambush.target!))){to=ambush.target!;claimed.add(ambush.victimId!);}
      }else if(!ambush&&(npcTurn(state)+1)%2===1){
        const options=neighbors(p).filter(q=>passable(level,q)&&!blocked.has(key(q)));
        const target=[...food].sort((a,b)=>distance(p,a)-distance(p,b))[0];
        if(seesPlayer)options.sort((a,b)=>distance(b,state.mouse)-distance(a,state.mouse));
        else if(target)options.sort((a,b)=>distance(a,target)-distance(b,target));
        to=options.length?seesPlayer||target?options[0]:options[(npcTurn(state)+i)%options.length]:null;
        if(to&&seesPlayer&&distance(to,state.mouse)<=distance(p,state.mouse))to=null;
      }
      plans.push({id:p.id,kind:p.kind,from,to,path:to?[to]:[],seesPlayer,resting:!to,...(ambush?{ambush}:{})});
      if(to){p.x=to.x;p.y=to.y;}continue;
    }
    const snakeThreats=p.kind==='mouse'?(state.prey??[]).filter(q=>q.kind==='snake'&&!q.ambush&&squareDistance(p,q)<=2&&sight(level,p,q)):[];
    const fleeFrom=[...(fleeTarget?[fleeTarget]:[]),...snakeThreats].sort((a,b)=>distance(p,a)-distance(p,b))[0];
    let climbed=p.climbed;
    if(p.kind==='squirrel'&&p.climbed){
      if(onRock(state,level)&&!otherThreat || p.id===ignorePlayerId || otherThreat?.kind==='owl' || state.species==='owl'&&seesPlayer || squareDistance(p,state.mouse)>5&&!otherThreat)climbed=false;
    }else if(p.kind==='squirrel'&&tileAt(level,p)==='tree'&&((['fox','bobcat','wolf','bear','falcon'].includes(state.species??''))&&seesPlayer || otherThreat&&otherThreat.kind!=='owl' || !seesPlayer&&(npcTurn(state)+i)%7===0))climbed=true;
    else{
      const blocked=new Set([...animals.filter(a=>a.id!==p.id),...state.snakes,...state.competitors??[],...predators.flatMap(a=>a.to?[a.to]:[]),...level.exits,state.mouse].map(key));
      const moves=p.kind==='beetle'?((npcTurn(state)+1)%2===0?0:1):p.kind==='lizard'?((npcTurn(state)+1)%3===0?0:1):state.species==='owl'&&(npcTurn(state)+1)%4===0?2:1;
      for(let n=0;n<moves;n++){
        const options=neighbors(p).filter(q=>passable(level,q)&&!blocked.has(key(q)));
        if(!options.length)break;
        if(fleeFrom)options.sort((a,b)=>distance(b,fleeFrom)-distance(a,fleeFrom));
        const to=fleeFrom?options[0]:options[(npcTurn(state)+i+n)%options.length];
        if(fleeFrom&&distance(to,fleeFrom)<=distance(p,fleeFrom))break;
        path.push(to);p.x=to.x;p.y=to.y;
      }
    }
    plans.push({id:p.id,kind:p.kind,from,to:path.at(-1)??null,path,seesPlayer,resting:!path.length,...(p.kind==='squirrel'?{climbed}: {})});
  }
  return plans;
}
