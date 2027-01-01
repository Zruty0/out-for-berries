import { expect,it } from 'vitest';
import { act,createEngine,newGame,planSnakes } from '../../src/game/engine';
import { BEAR_PREDATOR_POOLS,generateBearTrip } from '../../src/game/bear-generator';
import { generateFalconTrip } from '../../src/game/falcon-generator';
import { bearReach,resolveBearGrab } from '../../src/game/bear-predator';
import { generatedLevels,validTrip } from '../../src/game/generated';
import { prepareTrip } from '../../src/game/prepare-trip';
import { certifyTrip } from '../../src/calibration/direct-viability';
import { decodeSave } from '../../src/game/storage';
import { predatorEats } from '../../src/game/encounter-rules';
import { soundForAction } from '../../src/sounds';
import {bearThreatScene} from '../bear-threat-scenes';
import {canMove,boundTargets,vaultTargets,chargeTargets,levelOf,key} from '../../src/game/engine';
import type { Action,Level,Species } from '../../src/game/types';
const seeds=[835111,835222,835333];
function fixture(species:Species='deer'){
 const level:Level={id:'wildlife-v8-bear-test',name:'Bear',subtitle:'',intro:'',width:15,height:15,
  start:{x:7,y:5},exits:[{x:1,y:0}],food:[],beetles:[],prey:[],competitors:[],
  tiles:Array.from({length:15},(_,y)=>Array.from({length:15},(_,x)=>!x||!y||x===14||y===14?'rock':'ground')),
  snakes:[{id:'bear',kind:'bear',start:{x:5,y:5},patrol:[{x:5,y:5},{x:10,y:5}]}]};
 level.tiles[0][1]='exit';
 const engine=createEngine({mouse:[level],snake:[level],[species]:[level]});
 const state=engine.newGame(species);state.turn=1;state.snakes[0].lastSeen={...state.mouse};state.snakes[0].searchTurns=4;
 return {level,engine,state};
}
it('v18 has exactly the approved predator weights',()=>{
 expect(BEAR_PREDATOR_POOLS).toEqual({deer:[['wolf',60],['bear',40]],moose:[['wolf',75],['bear',25]],rabbit:[['fox',30],['wolf',20],['owl',20],['falcon',20],['bear',10]]});
 expect(predatorEats('bear','moose')).toBe(true);expect(predatorEats('bear','wolf')).toBe(false);
});
for(const species of ['rabbit','deer','moose'] as const)for(const difficulty of [1,25,98])it(species+' v18 changes only predator kinds and map identity at '+difficulty,()=>{
 const old=generateFalconTrip(species,difficulty,seeds),maps=generateBearTrip(species,difficulty,seeds);
 maps.forEach((m,i)=>{const prev=old[i];expect(m.level.id).toBe('bear-v18-'+species+'-'+(difficulty+i)+'-'+seeds[i]);
  expect({...m,level:{...m.level,id:prev.level.id,snakes:m.level.snakes.map((s,j)=>({...s,kind:prev.level.snakes[j].kind}))}}).toEqual(prev);
  expect(m.level.snakes.every(p=>BEAR_PREDATOR_POOLS[species]!.some(([kind])=>p.kind===kind))).toBe(true);
  if(m.difficulty===1)expect(m.level.snakes).toEqual([]);
 });
 const trip={version:18 as const,difficulty,seeds};expect(validTrip(trip)).toBe(true);expect(generatedLevels(species,trip)).toEqual(maps.map(m=>m.level));
 expect(decodeSave(JSON.stringify(newGame(species,trip)))).not.toBeNull();
 expect(generatedLevels(species,{...trip,version:17})).toEqual(old.map(m=>m.level));
});
for(const species of ['mouse','snake','squirrel','fox','owl','raccoon','bobcat','hedgehog','badger','wolf','bear','falcon'] as Species[])it(species+' v18 delegates exact v17 generation',()=>expect(generateBearTrip(species,3,seeds)).toEqual(generateFalconTrip(species,3,seeds)));
for(const species of ['rabbit','deer','moose'] as const)it(species+' bounded preparation certifies actual v18 danger, saves and reloads',()=>{
 const trip=prepareTrip({species,difficulty:3,baseSeed:835111,exclude:[]});expect(trip.version).toBe(19);
 const maps=generateBearTrip(species,3,trip.seeds);expect(certifyTrip(maps,trip).status).toBe('survived');
 const state=newGame(species,trip),loaded=decodeSave(JSON.stringify(state));expect(loaded).toEqual(state);
 expect(planSnakes(loaded!)).toEqual(planSnakes(state));expect(act(loaded!,{type:'wait'})).toEqual(act(state,{type:'wait'}));
},30000);
for(const species of ['rabbit','deer','moose'] as const)it(species+' sees all eight next-landing Grab squares and is caught diagonally',()=>{
 const {state,engine}=fixture(species),plan=engine.planSnakes(state)[0];
 expect(plan.to).toEqual({x:6,y:5});expect(plan.danger).toEqual([plan.to]);expect(plan.arc).toHaveLength(8);
 expect(plan.arc).toContainEqual({x:7,y:4});expect(engine.planSnakes(state)).toEqual([plan]);
 const next=engine.act(state,{type:'move',dx:0,dy:-1}).state;
 expect(next.status).toBe('caught');expect(next.mouse).toEqual({x:7,y:4});expect(next.message).toContain('bear’s Grab');
 expect({x:next.snakes[0].x,y:next.snakes[0].y}).toEqual(plan.to);expect(state.turn).toBe(1);
});
it('a committed Grab does not chase a dodging player',()=>{
 const {state,engine}=fixture(),plan=engine.planSnakes(state)[0],next=engine.act(state,{type:'move',dx:1,dy:0}).state;
 expect(next.status).toBe('playing');expect(next.mouse).toEqual({x:8,y:5});expect({x:next.snakes[0].x,y:next.snakes[0].y}).toEqual(plan.to);
});
for(const mode of ['rest','spot','stun','fear'] as const)it(mode+' has no Grab or threat squares',()=>{
 const {state,engine}=fixture();if(mode==='rest')state.turn=2;if(mode==='spot')state.snakes[0].lastSeen=null;if(mode==='stun')state.snakes[0].stunUntil=4;if(mode==='fear')state.snakes[0].fearUntil=8;
 const p=engine.planSnakes(state)[0];expect(p.arc).toEqual([]);expect(p.danger).toEqual([]);expect(engine.act(state,{type:'wait'}).state.status).toBe('playing');
});
it('Moose Charge cancels the Bear landing and Grab immediately, including the next stunned turn',()=>{
 const {state,engine}=fixture('moose');expect(engine.chargeTargets(state).some(p=>p.id==='bear')).toBe(true);
 const next=engine.act(state,{type:'charge',actor:'predator',id:'bear'}).state;
 expect(next.status).toBe('playing');expect(next.snakes[0].x).toBe(4);expect(engine.planSnakes(next)[0].arc).toEqual([]);
 expect(engine.act(next,{type:'wait'}).state.status).toBe('playing');
});
it('unseen Bear cannot capture a Rabbit entering its advertised physical reach, even with remembered terrain',()=>{
 const {state,engine}=fixture('rabbit');state.mouse={x:9,y:5};state.snakes[0].lastSeen={...state.mouse};state.seen.push('5,5');
 expect(engine.visibleTiles(state).has('5,5')).toBe(false);
 const next=engine.act(state,{type:'bound',dx:-2,dy:0}).state;expect(next.mouse).toEqual({x:7,y:5});expect(next.status).toBe('playing');expect(next.message).toContain('Grab stops short');
});
it('rock and actor corners block diagonal reach; no Grab through obstacles or exits',()=>{
 const {state,engine,level}=fixture();level.tiles[4][6]='rock';
 const p=engine.planSnakes(state)[0];expect(p.arc).not.toContainEqual({x:7,y:4});expect(p.arc).not.toContainEqual({x:6,y:4});
 expect(engine.act(state,{type:'move',dx:0,dy:-1}).state.status).toBe('playing');
 level.tiles[4][6]='ground';state.competitors=[{id:'block',kind:'wolf',x:6,y:4}];
 expect(bearReach(state,level,'bear',{x:6,y:5})).not.toContainEqual({x:7,y:4});
 level.tiles[6][6]='exit';expect(bearReach(state,level,'bear',{x:6,y:5})).not.toContainEqual({x:6,y:6});
});
it('a cleared obstruction never expands an already committed Grab',()=>{
 const {state,engine,level}=fixture();level.tiles[4][6]='rock';const plan=engine.planSnakes(state)[0];
 level.tiles[4][6]='ground';state.mouse={x:7,y:4};Object.assign(state.snakes[0],plan.to);state.turn++;
 resolveBearGrab(state,level,plan,new Set(['bear']));expect(state.status).toBe('playing');
});
it('a blocked/cancelled landing cannot Grab from the old location',()=>{
 const {state,engine,level}=fixture(),plan=engine.planSnakes(state)[0];state.mouse={x:6,y:4};state.turn++;
 resolveBearGrab(state,level,plan,new Set(['bear']));expect(state.status).toBe('playing');
});
it('captures all committed nearby quarry once, preserving food return accounting and silence',()=>{
 const {engine,level}=fixture();level.start={x:11,y:11};level.prey=[
  {id:'target',kind:'rabbit',x:7,y:5},{id:'diagonal',kind:'rabbit',x:7,y:4},{id:'large',kind:'deer',x:6,y:4},{id:'moose',kind:'moose',x:7,y:6}];
 const state=engine.newGame('deer');state.prey=structuredClone(level.prey);state.turn=1;state.snakes[0].lastSeen={x:7,y:5};state.snakes[0].quarry={id:'target',actor:'prey'};
 const p=engine.planSnakes(state)[0];expect(p.to).toEqual({x:6,y:5});
 const next=engine.act(state,{type:'wait'}).state;expect(next.prey).toEqual([]);expect(next.foodReturns).toHaveLength(4);
 expect(new Set(next.foodReturns!.map(p=>p.id)).size).toBe(4);expect(next.foodReturns!.every(p=>p.readyTurn===5)).toBe(true);
 expect(next.levelScore).toBe(0);expect(soundForAction(state,next,{type:'wait'})).toBeNull();
});
it('protected/non-quarry animals block reach and cannot become a meal',()=>{
 const {state,engine,level}=fixture();state.prey=[{id:'safe',kind:'rabbit',x:6,y:4,captureAfter:3},{id:'fox',kind:'fox',x:7,y:6}];
 const p=engine.planSnakes(state)[0];expect(p.arc).not.toContainEqual({x:6,y:4});expect(p.arc).not.toContainEqual({x:7,y:4});expect(p.arc).not.toContainEqual({x:7,y:6});
 Object.assign(state.snakes[0],p.to);state.mouse={x:11,y:11};state.turn++;resolveBearGrab(state,level,p,new Set(['bear']));expect(state.prey).toHaveLength(2);
});
it('legacy replay mode retains the old no-Grab Bear',()=>{
 const {level}=fixture();const engine=createEngine({mouse:[level],snake:[level],deer:[level]},{historicalApex:true}),state=engine.newGame('deer');state.turn=1;state.snakes[0].lastSeen={...state.mouse};
 expect(engine.planSnakes(state)[0].arc).toBeUndefined();expect(engine.act(state,{type:'wait'}).state.status).toBe('playing');
});
it('food-competitor Bears remain harmless to the player',()=>{
 const {level,engine}=fixture('bear');level.snakes=[];level.competitors=[{id:'rival',kind:'bear',x:5,y:5}];level.food=[{id:'berry',kind:'berry',x:6,y:5}];
 const s=engine.newGame('bear'),next=engine.act(s,{type:'wait'}).state;expect(next.status).toBe('playing');expect(next.levelScore).toBe(0);expect(next.competitors![0].x).toBe(6);
});

for(const species of ['rabbit','deer','moose'] as const)it(species+' Bear meal persists the removed-competitor ledger without rewards',()=>{
 const s=bearThreatScene(species),bear=planSnakes(s).find(p=>p.kind==='bear')!,l=levelOf(s),rival=s.competitors![0];
 const cell=bear.arc!.find(p=>p.x===bear.to!.x&&p.y!==bear.to!.y&&!s.food.some(f=>key(f)===key(p)))!;expect(cell).toBeDefined();
 Object.assign(rival,cell);expect(decodeSave(JSON.stringify(s))).toEqual(s);
 const before=s.levelScore,next=act(s,{type:'move',dx:1,dy:0}).state;
 expect(next.status).toBe('playing');expect(next.removedCompetitors).toContain(rival.id);expect(next.competitors!.some(p=>p.id===rival.id)).toBe(false);
 expect(next.levelScore-before).toBeGreaterThanOrEqual(0);expect(l.competitors!.some(p=>p.id===rival.id)).toBe(true);
 expect(decodeSave(JSON.stringify(next))).toEqual(next);expect(act(decodeSave(JSON.stringify(next))!,{type:'wait'})).toEqual(act(next,{type:'wait'}));
});
for(const species of ['rabbit','deer','moose'] as const)it(species+' v18 accepted moves/abilities/retries conserve food and saved state for 200 actions',()=>{
 let s=bearThreatScene(species),seed=41;
 for(let i=0;i<200;i++){
  const actions:Action[]=[{type:'wait'},...[[0,-1],[1,0],[0,1],[-1,0]].filter(([dx,dy])=>canMove(s,dx,dy)).map(([dx,dy])=>({type:'move' as const,dx,dy})),
   ...boundTargets(s).map(p=>({type:'bound' as const,dx:p.x-s.mouse.x,dy:p.y-s.mouse.y})),...vaultTargets(s).map(p=>({type:'vault' as const,dx:p.x-s.mouse.x,dy:p.y-s.mouse.y})),
   ...chargeTargets(s).map(p=>({type:'charge' as const,id:p.id,actor:p.actor}))];
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  if(s.status==='won')break;
  const action:Action=s.status==='caught'?{type:'retry'}:s.status==='between'?{type:'continue'}:actions[seed%actions.length];
  const next=act(s,action);expect(next.accepted).toBe(true);s=next.state;expect(decodeSave(JSON.stringify(s))).toEqual(s);
  const l=levelOf(s),original=l.food.length+l.beetles.length+(l.prey?.length??0);
  expect(s.food.length+s.beetles.length+(s.prey?.length??0)+(s.foodReturns?.length??0)+Object.values(s.tally).reduce((n,v)=>n+v,0)).toBe(original);
  const animals=[s.mouse,...s.snakes,...s.competitors??[],...s.prey??[],...s.beetles];
  if(s.status!=='caught')expect(new Set(animals.map(key)).size).toBe(animals.length);
 }
});
