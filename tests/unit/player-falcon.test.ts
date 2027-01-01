import { describe,it,expect } from 'vitest';
import { createEngine,newGame,act,levelOf,totalScore } from '../../src/game/engine';
import { falconMoves } from '../../src/game/falcon';
import { playerFlights,resolvePlayerFlight } from '../../src/game/player-falcon';
import { falconEscapeRoute,certifyFalcon } from '../../src/game/falcon-certificate';
import { generateFalconTrip,falconInventory } from '../../src/game/falcon-generator';
import { generateBuffetTrip } from '../../src/game/buffet-generator';
import { directScoreCeiling } from '../../src/game/scoring';
import { foodValue } from '../../src/calibration/generator';
import { decodeSave,recordBest,unlockedLevel,loadStar } from '../../src/game/storage';
import { prepareTrip } from '../../src/game/prepare-trip';
import { queueFoodReturn } from '../../src/game/food-return';
import { key } from '../../src/game/geometry';
import type { Action,GameState,Level,Prey,Species } from '../../src/game/types';
const E={x:1,y:0},NE={x:1,y:-1},seeds=[835111,835222,835333];
function fixture(prey:Prey[]=[]){
 const level:Level={id:'flight',name:'Flight',subtitle:'',intro:'',width:20,height:20,start:{x:8,y:8},exits:[{x:1,y:0}],food:[],beetles:[],prey,snakes:[],competitors:[],tiles:Array.from({length:20},(_,y)=>Array.from({length:20},(_,x)=>!x||!y||x===19||y===19?'rock':'ground'))};level.tiles[0][1]='exit';
 const engine=createEngine({mouse:[level],snake:[level],falcon:[level]});const state=engine.newGame('falcon');return {level,engine,state};
}
const moving=(s:GameState,heading=E,steps:1|2=1)=>Object.assign(s,{turn:2,flight:{heading,steps}});
const prey=(id:string,x:number,y:number,kind:Prey['kind']='mouse'):Prey=>({id,x,y,kind,...(kind==='rabbit'?{boundRest:false}:{})});
const roundtrip=(s:GameState)=>expect(decodeSave(JSON.stringify(s))).toEqual(s);
describe('playable Falcon momentum',()=>{
 it('starts with exactly four cardinal flights and has no ordinary movement, hunger, Hide or Climb',()=>{
  const {engine,state}=fixture();expect(engine.flightChoices(state).map(p=>[p.dx,p.dy])).toEqual([[0,-1],[1,0],[0,1],[-1,0]]);
  expect(state.flight).toEqual({heading:null,steps:0});expect(state.hunger).toBeUndefined();expect(engine.canHide(state)).toBe(false);expect(engine.canClimb(state)).toBe(false);
  for(const action of [{type:'move',dx:1,dy:0},{type:'fly',dx:1,dy:1},{type:'fly',dx:2,dy:0},{type:'stop'},{type:'hide'},{type:'climb'},{type:'pounce',dx:1,dy:0},{type:'fly',dx:NaN,dy:0}] as Action[])expect(engine.act(state,action)).toEqual({state,accepted:false});
  expect(engine.act(state,{type:'wait'}).state.flight).toEqual(state.flight);
 });
 for(const heading of [{x:0,y:-1},E,{x:0,y:1},{x:-1,y:0},NE,{x:1,y:1},{x:-1,y:1},{x:-1,y:-1}])it('uses exact approved relative paths after '+key(heading),()=>{
  const {engine,state}=fixture();moving(state,heading);
  expect(engine.flightChoices(state).map(p=>p.path)).toEqual(falconMoves(heading,1).filter(p=>p.length).map(steps=>{let p=state.mouse;return steps.map(d=>p={x:p.x+d.x,y:p.y+d.y});}));
  expect(engine.act(state,{type:'fly',dx:-heading.x,dy:-heading.y}).accepted).toBe(false);
 });
 it('saves final-segment heading after a diagonal bend, must slow before stopping, and never turns on rejected input',()=>{
  const {engine,state}=fixture();moving(state,NE);
  const next=engine.act(state,{type:'fly',dx:2,dy:-1}).state;expect(next.mouse).toEqual({x:10,y:7});expect(next.flight).toEqual({heading:E,steps:2});expect(next.turn).toBe(3);
  for(const action of [{type:'stop'},{type:'wait'},{type:'fly',dx:-1,dy:0},{type:'fly',dx:0,dy:1}] as Action[])expect(engine.act(next,action)).toEqual({state:next,accepted:false});
  const slow=engine.act(next,{type:'fly',dx:1,dy:0}).state,stopped=engine.act(slow,{type:'stop'}).state;
  expect(stopped.flight).toEqual({heading:null,steps:0});expect(stopped.turn).toBe(5);expect(engine.act(stopped,{type:'fly',dx:-1,dy:0}).accepted).toBe(true);
 });
 it('lands and stops above empty trees, flies over/onto interior rock, and cannot cross boundary rock',()=>{
  const {engine,level,state}=fixture();moving(state);level.tiles[8][9]='tree';level.tiles[8][10]='rock';
  expect(engine.flightChoices(state).some(p=>p.dx===1&&p.dy===0)).toBe(true);
  const perched=engine.act(state,{type:'fly',dx:1,dy:0}).state,stopped=engine.act(perched,{type:'stop'}).state;
  expect(stopped.mouse).toEqual({x:9,y:8});expect(stopped.flight).toEqual({heading:null,steps:0});
  const next=engine.act(state,{type:'fly',dx:2,dy:0});expect(next.accepted).toBe(true);expect(next.state.mouse).toEqual({x:10,y:8});
  state.mouse={x:18,y:8};expect(engine.flightChoices(state).some(p=>p.dx>0)).toBe(false);
 });
 it('filters a two-cell boundary dead end and collision holding preserves two-step momentum',()=>{
  const {engine,state,level}=fixture();moving(state);state.mouse={x:16,y:1};level.tiles[2][19]='rock';
  expect(engine.flightChoices(state).some(p=>p.dx===2&&p.dy===0)).toBe(false);
  state.mouse={x:10,y:8};moving(state,E,2);state.competitors=[{id:'a',kind:'bobcat',x:11,y:8},{id:'b',kind:'bobcat',x:11,y:7},{id:'c',kind:'bobcat',x:11,y:9}];
  expect(engine.flightChoices(state)).toEqual([]);const next=engine.act(state,{type:'wait'});expect(next.accepted).toBe(true);expect(next.state.flight).toEqual(state.flight);expect(engine.act(state,{type:'stop'}).accepted).toBe(false);
 });
});
describe('committed Falcon capture and refuge',()=>{
 it('captures transit and landing only, exactly once, before committed prey move',()=>{
  const {engine,state}=fixture([prey('a',9,8),prey('b',10,8,'rabbit'),prey('arc',11,8)]);moving(state);
  const flight=engine.flightChoices(state).find(p=>p.dx===2&&p.dy===0)!;expect(flight.captures).toEqual(['a','b']);expect(flight.arc).toEqual([]);
  const next=engine.act(state,{type:'fly',dx:2,dy:0}).state;expect(next.levelScore).toBe(75);expect(next.tally.mouse).toBe(1);expect(next.tally.rabbit).toBe(1);expect(next.prey!.map(p=>p.id)).toEqual(['arc']);expect(next.foodReturns).toBeUndefined();
 });
 for(const [positions,id] of [[[[10,8],[10,7],[10,9]],'0'],[[[10,7],[10,9]],'0'],[[[10,9]],'0']] as [number[][],string][])it('takes one arc prey, direct then left then right '+JSON.stringify(positions),()=>{
  const {engine,state}=fixture(positions.map((p,i)=>prey(String(i),p[0],p[1])));moving(state);const choice=engine.flightChoices(state).find(p=>p.dx===1&&p.dy===0)!;expect(choice.captures).toEqual([id]);
  const next=engine.act(state,{type:'fly',dx:1,dy:0}).state;expect(next.tally.mouse).toBe(1);expect(next.prey!.some(p=>p.id===id)).toBe(false);
 });
 it('never uses the intermediate-cell arc of a two-cell move',()=>{
  const {engine,state}=fixture([prey('not-destination-arc',10,7)]);moving(state);const next=engine.act(state,{type:'fly',dx:2,dy:0}).state;expect(next.levelScore).toBe(0);expect(next.prey).toHaveLength(1);
 });
 for(const kind of ['owl','squirrel'] as const)it('protects '+kind+' tree refuge, including crossing it',()=>{
  const {engine,state,level}=fixture([{...prey('safe',9,8,kind),...(kind==='squirrel'?{climbed:true}:{})},prey('meal',10,8)]);moving(state);level.tiles[8][9]='tree';
  expect(engine.act(state,{type:'fly',dx:1,dy:0}).accepted).toBe(false);
  const next=engine.act(state,{type:'fly',dx:2,dy:0}).state;expect(next.tally.mouse).toBe(1);expect(next.tally[kind]??0).toBe(0);expect(next.prey!.some(p=>p.id==='safe')).toBe(true);
 });
 for(const kind of ['owl','squirrel'] as const)it('omits protected '+kind+' cells from grab previews but keeps empty trees and exposed prey',()=>{
  const safe={...prey('safe',10,8,kind),...(kind==='squirrel'?{climbed:true}:{})};
  const {engine,state,level}=fixture([safe]);moving(state);level.tiles[8][10]='tree';
  const choice=()=>engine.flightChoices(state).find(p=>p.dx===1&&p.dy===0)!;
  expect(choice().arc).toEqual([{x:10,y:7},{x:10,y:9}]);expect(choice().captures).toEqual([]);
  if(kind==='squirrel')state.prey![0].climbed=false;else level.tiles[8][10]='ground';
  expect(choice().arc).toContainEqual({x:10,y:8});expect(choice().captures).toEqual(['safe']);
  state.prey=[];level.tiles[8][10]='tree';expect(choice().arc).toContainEqual({x:10,y:8});
 });
 it('collects an exposed Owl and grounded Squirrel using existing prey prices',()=>{
  const {engine,state}=fixture([prey('o',9,8,'owl'),prey('s',10,8,'squirrel')]);moving(state);const next=engine.act(state,{type:'fly',dx:2,dy:0}).state;expect(next.levelScore).toBe(90);expect(next.prey).toEqual([]);
 });
 it('does not disclose, capture or overlap a concealed Snake even after discovery; interruption does not retarget',()=>{
  const {engine,state,level}=fixture([{...prey('hidden',10,8,'snake'),ambush:{start:1,end:6,discovered:true}},prey('new-arc',10,7)]);moving(state);level.tiles[8][10]='grass';
  const before=structuredClone(state),next=engine.act(state,{type:'fly',dx:2,dy:0});expect(next.accepted).toBe(true);expect(next.state.mouse).toEqual({x:9,y:8});expect(next.state.flight).toEqual({heading:E,steps:1});expect(next.state.levelScore).toBe(0);expect(next.state.prey!.some(p=>p.id==='hidden')).toBe(true);expect(state).toEqual(before);
 });
 it('never acquires capture permission from post-input visibility',()=>{
  const {state,level}=fixture([prey('not-seen',11,8)]);moving(state);const visible=new Set(['8,8','9,8','10,8']);
  const planned=playerFlights(state,level,visible).find(p=>p.dx===2&&p.dy===0)!;expect(planned.captures).toEqual([]);visible.add('11,8');
  resolvePlayerFlight(state,level,planned,visible,new Set());expect(state.levelScore).toBe(0);
 });
 it('blocks unseen predators without collecting beyond; known predators remain lethal',()=>{
  for(const seen of [false,true]){
   const {state,level}=fixture([prey('after',10,8)]);moving(state);state.snakes=[{id:'hunter',x:9,y:8,patrolIndex:0,lastSeen:null,searchTurns:0,alert:false}];
   const visible=new Set(['8,8','9,8','10,8']),choice=playerFlights(state,level,visible).find(p=>p.dx===2&&p.dy===0)!;
   resolvePlayerFlight(state,level,choice,visible,new Set(seen?['hunter']:[]));expect(state.status).toBe(seen?'caught':'playing');expect(state.levelScore).toBe(0);
  }
 });
 it('never uses competitors as food or legal transit/landing cells',()=>{
  const {engine,state}=fixture();moving(state);state.competitors=[{id:'r',kind:'bobcat',x:9,y:8}];expect(engine.act(state,{type:'fly',dx:2,dy:0}).accepted).toBe(false);expect(engine.act(state,{type:'fly',dx:1,dy:0}).accepted).toBe(false);
 });
});
describe('Falcon v17 generated/save/accounting contracts',()=>{
 for(const difficulty of [1,25,98])it('generates, certifies, replays and reloads all three maps at '+difficulty,()=>{
  const trip={version:17 as const,difficulty,seeds},maps=generateFalconTrip('falcon',difficulty,seeds),certificate=certifyFalcon(maps,trip);expect(certificate.status).toBe('survived');
  let s=newGame('falcon',trip);roundtrip(s);
  for(const map of maps){expect(map.level.snakes).toEqual([]);expect(map.level.competitors!.every(p=>p.kind==='bobcat')).toBe(true);expect(map.level.prey!.length).toBe(Object.values(falconInventory(map.level.width,map.level.height)).reduce((n,v)=>n+v,0));expect(map.foodValue).toBe(foodValue(map.level));}
  expect(directScoreCeiling('falcon',difficulty,17)).toBeCloseTo(maps.reduce((n,m)=>n+m.foodValue*1.025**(m.difficulty-1),0),8);
  for(const a of certificate.actions){const before=s,next=act(s,a);expect(next.accepted).toBe(true);s=next.state;expect(s.hunger).toBeUndefined();roundtrip(s);if(a.type==='continue')expect(s.flight).toEqual({heading:null,steps:0});expect(act(decodeSave(JSON.stringify(before))!,a).state).toEqual(s);}
  expect(s.status).toBe('won');expect(s.completed).toHaveLength(3);expect(totalScore(s)).toBeGreaterThanOrEqual(0);
  const data=new Map<string,string>(),store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}};
  recordBest(store,s);expect(unlockedLevel(store,'falcon')).toBe(Math.min(98,difficulty+1));expect(unlockedLevel(store,'mouse')).toBe(1);expect(loadStar(store,'falcon',difficulty)).not.toBeNull();
 },30000);
 it('bounded preparation uses the actual momentum engine, without hunger or score screening',()=>{const result=prepareTrip({species:'falcon',difficulty:25,exclude:[],baseSeed:314159});expect(result.version).toBe(19);expect(result.seeds).toHaveLength(3);},30000);
 for(const species of ['mouse','snake','squirrel','fox','owl','rabbit','raccoon','deer','bobcat','hedgehog','badger','moose','wolf','bear'] as Species[])it(species+' v17 keeps exact v16 maps',()=>expect(generateFalconTrip(species,3,seeds)).toEqual(generateBuffetTrip(species,3,seeds)));
 it('rejects malformed momentum, wrong-version Falcon, hunger and non-Falcon flight fields',()=>{
  const s=newGame('falcon',{version:17,difficulty:1,seeds});roundtrip(s);
  for(const patch of [{flight:undefined},{flight:null},{flight:{steps:3,heading:E}},{flight:{steps:0,heading:E}},{flight:{steps:1,heading:null},turn:1},{flight:{steps:1,heading:{x:2,y:0}},turn:2},{flight:{steps:2,heading:NE},turn:2},{flight:{steps:2,heading:E},turn:1},{hidden:true},{hunger:{reserve:100}},{trip:{...s.trip,version:16}}])expect(decodeSave(JSON.stringify({...s,...patch}))).toBeNull();
  expect(decodeSave(JSON.stringify({...newGame('owl',{version:17,difficulty:1,seeds}),flight:{steps:0,heading:null}}))).toBeNull();
 });
 it('NPC-eaten food returns once; player food never joins that ledger; protected Owl positions reload',()=>{
  let s=newGame('falcon',{version:17,difficulty:3,seeds});const meal=s.prey![0],owl=s.prey!.find(p=>p.kind==='owl')!,level=levelOf(s);
  const tree=level.tiles.flatMap((row,y)=>row.flatMap((t,x)=>t==='tree'?[{x,y}]:[])).find(p=>![s.mouse,...s.prey!,...s.competitors!].some(q=>key(q)===key(p)))!;Object.assign(owl,tree);roundtrip(s);
  expect(queueFoodReturn(s,meal.id)).toBe(true);expect(queueFoodReturn(s,meal.id)).toBe(false);roundtrip(s);
  for(let n=0;n<3;n++)s=act(s,{type:'wait'}).state;roundtrip(s);expect(s.foodReturns?.some(p=>p.id===meal.id)??false).toBe(false);expect(s.prey!.some(p=>p.id===meal.id)).toBe(true);expect(s.levelScore).toBe(0);
 });
 it('exit route has real flight/stop actions and resets momentum on continue/retry',()=>{
  const s=newGame('falcon',{version:17,difficulty:1,seeds}),route=falconEscapeRoute(s,levelOf(s));expect(route!.some(a=>a.type==='fly')).toBe(true);expect(route!.every(a=>a.type==='fly'||a.type==='stop')).toBe(true);
  const retry=act({...s,status:'caught',flight:{heading:E,steps:2},turn:5},{type:'retry'}).state;expect(retry.flight).toEqual({heading:null,steps:0});expect(retry.retries).toBe(1);roundtrip(retry);
 });
});
