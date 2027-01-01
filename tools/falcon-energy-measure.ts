import {createEngine,levelOf,totalScore} from '../src/game/engine';
import {generateBearTrip} from '../src/game/bear-generator';
import {certifyFalcon,falconEscapeRoute} from '../src/game/falcon-certificate';
import {completionStar} from '../src/game/awards';
import {falconAir,falconEdible,canStop} from '../src/game/player-falcon';
import {falconEnergyCapacity,terrainFlightTurns} from '../src/game/falcon-energy';
import {key,squareDistance,tileAt} from '../src/game/geometry';
import type {Action,GameState} from '../src/game/types';
const engine=createEngine();
const meals=(s:GameState)=>Object.values(s.tally).reduce((a,b)=>a+b,0);
function forage(initial:GameState,mode:'ordinary'|'efficient'|'slow',area:number){
 let s=structuredClone(initial);const visited=new Map<string,number>(),trace:{turn:number;meals:number;score:number}[]=[],actions:Action[]=[];
 const limit=mode==='ordinary'?Math.ceil(area*.25):Math.min(4000,Math.ceil(area*2));let rest=0;
 for(let i=0;i<limit&&s.status==='playing';i++){
  if(!(s.prey?.length||s.foodReturns?.length))break;
  const l=levelOf(s),visible=engine.visibleTiles(s),targets=(s.prey??[]).filter(p=>falconEdible(s,l,p)&&(mode==='efficient'||visible.has(key(p))));
  const distance=(p:{x:number;y:number})=>targets.length?Math.min(...targets.map(t=>squareDistance(p,t))):0;
  const old=distance(s.mouse),choices=engine.flightChoices(s).filter(p=>tileAt(l,p)!=='exit');
  const ranked=choices.map(p=>({action:{type:'fly',dx:p.dx,dy:p.dy} as Action,score:p.captures.length*1000+(old-distance(p))*8-(visited.get(key(p))??0)*3+p.path.filter(q=>!visited.has(key(q))).length*4+p.path.length}));
  if(canStop(s))ranked.push({action:{type:'stop'},score:targets.length?2:0});
  ranked.sort((a,b)=>b.score-a.score);let action=ranked[0]?.action??{type:'wait'} as Action;
  if(rest&&canStop(s)){action={type:'stop'};rest--;}else if(rest&&!s.flight!.steps){action={type:'wait'};rest--;}
  const before=meals(s),next=engine.act(s,action);if(!next.accepted)break;actions.push(action);s=next.state;if(mode==='slow'&&meals(s)>before)rest=2;visited.set(key(s.mouse),(visited.get(key(s.mouse))??0)+1);trace.push({turn:s.turn,meals:meals(s),score:s.levelScore});
 }
 const forageTurns=s.turn,forageMeals=meals(s);let route:Action[]=[];
 for(let n=0;n<8*(levelOf(s).width+levelOf(s).height)&&s.status==='playing';n++){
  if(!route.length)route=falconEscapeRoute(s,levelOf(s))??[];let action=route.shift()??{type:'wait'};let next=engine.act(s,action);
  if(!next.accepted){route=[];action={type:'wait'};next=engine.act(s,action);if(!next.accepted)break;}actions.push(action);s=next.state;
 }
 return {forageTurns,forageMeals,totalTurns:s.turn,status:s.status,fullClear:!(s.prey?.length||s.foodReturns?.length),trace,final:s,actions};
}
/** Replayable v19 outcomes on a fixed development subset; failures are retained. */
export function playEnergySamples(){
 const rows=[];
 for(const difficulty of [1,2,5,25,98])for(const mode of ['ordinary','efficient','slow'] as const){
  const trip={version:19 as const,difficulty,seeds:[835111,835222,835333]},actions:Action[]=[];let s=engine.newGame('falcon',trip);
  for(let map=0;map<3;map++){
   const l=levelOf(s),area=l.tiles.reduce((n,row,y)=>n+row.filter((_,x)=>falconAir(l,{x,y})).length,0),result=forage(s,mode,area);s=result.final;actions.push(...result.actions);
   if(s.status!=='between')break;
   const action={type:'continue'} as const;s=engine.act(s,action).state;actions.push(action);
  }
  const row={trip,mode,status:s.status,cause:s.deathCause,star:completionStar(s),score:totalScore(s),map:s.levelIndex+1,turn:s.turn,remaining:falconEnergyCapacity(levelOf(s))-s.turn,completed:s.completed,tally:s.tally,actions};rows.push(row);console.log(JSON.stringify({...row,actions:actions.length}));
 }
 return {profile:19,description:'Actual energy-enabled engine, unchanged policies, fixed development subset. Omniscient efficient policy is not human balance evidence. All failures preserved; no retuning.',rows};
}
export function measure(check=false){
 const rows:unknown[]=[];
 for(const difficulty of [1,2,5,10,25,50,98]){
  const seeds=check?[921431,921542,921653]:[835111,835222,835333],trip={version:18 as const,difficulty,seeds},maps=generateBearTrip('falcon',difficulty,seeds),proof=certifyFalcon(maps,trip);
  if(proof.status!=='survived'){rows.push({difficulty,seeds,status:proof.status});continue;}
  let s=engine.newGame('falcon',trip),index=0;const starts=[structuredClone(s)];
  for(const action of proof.actions){s=engine.act(s,action).state;if(action.type==='continue')starts.push(structuredClone(s));}
  for(const start of starts){
   const level=levelOf(start),area=level.tiles.reduce((n,row,y)=>n+row.filter((_,x)=>falconAir(level,{x,y})).length,0),normal=forage(start,'ordinary',area),efficient=forage(start,'efficient',area),slow=forage(start,'slow',area);
   const candidates=[.3,.35,.45].map(coefficient=>{const budget=Math.max(60,Math.ceil(area*coefficient),terrainFlightTurns(level)+20),at=slow.trace.filter(p=>p.turn<=budget).at(-1);return {coefficient,budget,normalFits:(normal.status==='between'||normal.status==='won')&&normal.totalTurns<=budget,slowFits:(slow.status==='between'||slow.status==='won')&&slow.totalTurns<=budget,mealsByBudget:at?.meals??0};});
   const row={difficulty:difficulty+index++,seed:level.id,area,minimum:terrainFlightTurns(level),capacity:falconEnergyCapacity(level),directTurns:proof.state.completed[start.levelIndex].turns,foods:start.prey!.length,normal:{...normal,trace:undefined,final:undefined,actions:undefined},efficient:{...efficient,trace:undefined,final:undefined,actions:undefined},slow:{...slow,trace:undefined,final:undefined,actions:undefined},candidates};rows.push(row);console.log(JSON.stringify(row));
  }
 }
 return {sample:check?'check':'development',description:'Fixed seeds; visible greedy exploration for area/4 turns then exit; omniscient efficient cleanup; visible slow cleanup with two accepted Stop/Wait actions after each capture, bounded by 2*area (max4000), then exit. Bounded heuristic observations, not human balance.',rows};
}
