import { describe,it,expect } from 'vitest';
import { createEngine,newGame,levelOf,visibleTiles,act,planPrey } from '../../src/game/engine';
import { decodeSave } from '../../src/game/storage';
import { key } from '../../src/game/geometry';
import { soundForAction } from '../../src/sounds';
import { playerFalconTreeScene,playerFalconOwlScene } from '../player-falcon-scenes';
import type { Level,Point,Prey } from '../../src/game/types';
function scene(prey:Prey[]=[{id:'owl',kind:'owl',x:12,y:8}]){
 const level:Level={id:'watch',name:'Watch',subtitle:'',intro:'',width:20,height:20,start:{x:8,y:8},exits:[{x:1,y:0}],food:[],beetles:[],prey,snakes:[],competitors:[],tiles:Array.from({length:20},(_,y)=>Array.from({length:20},(_,x)=>!x||!y||x===19||y===19?'rock':'ground'))};level.tiles[0][1]='exit';
 const engine=createEngine({mouse:[level],snake:[level],falcon:[level]}),state=engine.newGame('falcon');state.turn=2;return {engine,state,level};
}
describe('Falcon tree hover and Owl observation',()=>{
 it('selects the existing movement/pickup cue for flights without opening or playing audio',()=>{
  const {engine,state}=scene([]),action={type:'fly',dx:1,dy:0} as const,next=engine.act(state,action).state;
  expect(soundForAction(state,next,action)).toBe('footstep');expect(soundForAction(state,state,action)).toBeNull();
  expect(soundForAction(next,engine.act(next,{type:'stop'}).state,{type:'stop'})).toBeNull();
  const food=scene([{id:'meal',kind:'mouse',x:9,y:8}]),eaten=food.engine.act(food.state,action).state;
  expect(soundForAction(food.state,eaten,action)).toBe('crunch');
 });
 for(const [name,watch,flee,observe] of [['first sight',undefined,false,true],['closer',{x:7,y:8},true,false],['away',{x:9,y:8},false,false],['still',{x:8,y:8},false,true]] as [string,Point|undefined,boolean,boolean][])it('Owl '+name+' has deterministic committed intention',()=>{
  const {engine,state}=scene();if(watch)state.prey![0].falconWatch=watch;const before=structuredClone(state),plan=engine.planPrey(state)[0];
  expect(plan.seesPlayer).toBe(true);expect(plan.fleeing).toBe(flee);expect(plan.observing).toBe(observe);expect(!!plan.to).toBe(!observe);expect(engine.planPrey(state)[0]).toEqual(plan);expect(state).toEqual(before);
 });
 for(const range of [1,2])for(const diagonal of [false,true])for(const mode of ['first sight','still','retreat'])it(`Owl flees at range ${range}, diagonal ${diagonal}, Falcon ${mode}`,()=>{
  const {engine,state}=scene([{id:'owl',kind:'owl',x:8+range,y:8+(diagonal?range:0)}]);
  if(mode!=='first sight')state.prey![0].falconWatch={x:mode==='retreat'?9:8,y:8};
  const before=structuredClone(state),plan=engine.planPrey(state)[0];expect(plan.fleeing).toBe(true);expect(plan.observing).toBe(false);expect(plan.to).not.toBeNull();
  expect(Math.abs(plan.to!.x-8)+Math.abs(plan.to!.y-8)).toBeGreaterThan(range*(diagonal?2:1));expect(state).toEqual(before);
 });
 it('at range three a stationary Falcon is watched and a retreat permits patrol',()=>{
  const {engine,state}=scene([{id:'owl',kind:'owl',x:11,y:8,falconWatch:{x:8,y:8}}]);expect(engine.planPrey(state)[0].observing).toBe(true);
  state.prey![0].falconWatch={x:9,y:8};const plan=engine.planPrey(state)[0];expect(plan.fleeing).toBe(false);expect(plan.observing).toBe(false);expect(plan.to).not.toBeNull();
 });
 it('nearby flight preserves the existing rest cadence and tree refuge',()=>{
  const {engine,state,level}=scene([{id:'owl',kind:'owl',x:10,y:8}]);state.turn=3;
  expect(engine.planPrey(state)[0]).toMatchObject({fleeing:true,to:null});state.turn=2;level.tiles[8][10]='tree';expect(engine.planPrey(state)[0]).toMatchObject({fleeing:true,to:null});
 });
 it('observes the first approach without retroactive replanning, then advertises flight away',()=>{
  const {engine,state}=scene();const before=engine.planPrey(state)[0];expect(before.to).toBeNull();
  const next=engine.act(state,{type:'fly',dx:1,dy:0}).state;expect(next.prey![0]).toMatchObject({x:12,y:8,falconWatch:{x:8,y:8}});
  expect(engine.planPrey(next)[0].fleeing).toBe(true);
 });
 it('does not interpret the Owl moving toward a stationary Falcon as a Falcon approach',()=>{
  const {engine,state}=scene();Object.assign(state.prey![0],{x:11,y:8,falconWatch:{...state.mouse}});expect(engine.planPrey(state)[0].fleeing).toBe(false);
 });
 it('losing sight resumes patrol and clears observation; first reacquisition watches again',()=>{
  const {engine,state}=scene();state.prey![0].falconWatch={x:8,y:8};state.mouse={x:4,y:8};
  const plan=engine.planPrey(state)[0];expect(plan.seesPlayer).toBe(false);expect(plan.to).not.toBeNull();
  const next=engine.act(state,{type:'wait'}).state;expect(next.prey![0].falconWatch).toBeUndefined();next.mouse={x:next.prey![0].x-3,y:next.prey![0].y};expect(engine.planPrey(next)[0].observing).toBe(true);
 });
 for(const kind of ['owl','squirrel'] as const)it('interrupted transit cannot leave Falcon overlapping protected '+kind+' on a tree',()=>{
  const {engine,state,level}=scene([{id:'safe',kind,x:9,y:8,...(kind==='squirrel'?{climbed:true}:{})},{id:'hidden',kind:'snake',x:10,y:8,ambush:{start:1,end:6,discovered:false}}]);
  level.tiles[8][9]='tree';level.tiles[8][10]='grass';state.flight={heading:{x:1,y:0},steps:1};
  expect(engine.act(state,{type:'fly',dx:1,dy:0}).accepted).toBe(false);
  const next=engine.act(state,{type:'fly',dx:2,dy:0}).state;expect(next.mouse).toEqual(state.mouse);expect(next.flight).toEqual(state.flight);expect(next.levelScore).toBe(0);
 });
 it('real generated tree landing, Stop and reload preserve unique occupancy and heading',()=>{
  const {state,choice}=playerFalconTreeScene();let next=act(state,{type:'fly',dx:choice.dx,dy:choice.dy}).state;
  expect(levelOf(next).tiles[next.mouse.y][next.mouse.x]).toBe('tree');expect(decodeSave(JSON.stringify(next))).toEqual(next);
  next=act(next,{type:'stop'}).state;expect(next.flight).toEqual({heading:null,steps:0});expect(decodeSave(JSON.stringify(next))).toEqual(next);
 });
 it('real observed approach and retreat survive reload with exact plans and no changed inventory',()=>{
  const {state,owl}=playerFalconOwlScene();let next=act(state,{type:'fly',dx:1,dy:0}).state;
  expect(planPrey(next).find(p=>p.id===owl)!.fleeing).toBe(true);expect(decodeSave(JSON.stringify(next))).toEqual(next);
  next=act(next,{type:'stop'}).state;next=act(next,{type:'fly',dx:-1,dy:0}).state;
  const plan=planPrey(next).find(p=>p.id===owl)!;expect(plan.seesPlayer).toBe(true);expect(plan.fleeing).toBe(false);expect(plan.observing).toBe(false);
  expect(planPrey(decodeSave(JSON.stringify(next))!)).toEqual(planPrey(next));
 });
 it('old v17 Owl saves remain valid; malformed or wrong-role watch state is rejected',()=>{
  const s=newGame('falcon',{version:17,difficulty:1,seeds:[835111,835222,835333]}),owl=s.prey!.find(p=>p.kind==='owl')!;expect(decodeSave(JSON.stringify(s))).toEqual(s);
  owl.falconWatch={...s.mouse};expect(decodeSave(JSON.stringify(s))).toBeNull();s.turn=1;expect(decodeSave(JSON.stringify(s))).toEqual(s);
  for(const bad of [null,{x:-1,y:1},{x:1.5,y:1},{x:0,y:0},{x:'1',y:1}]){const v=structuredClone(s) as any;v.prey.find((p:Prey)=>p.id===owl.id).falconWatch=bad;expect(decodeSave(JSON.stringify(v))).toBeNull();}
  delete owl.falconWatch;s.prey!.find(p=>p.kind==='mouse')!.falconWatch={...s.mouse};expect(decodeSave(JSON.stringify(s))).toBeNull();
 });
 it('Owl observation accepts an above-tree Falcon position without repairing unrelated fog',()=>{
  const {state,choice}=playerFalconTreeScene(),level=levelOf(state),tree={x:choice.x,y:choice.y};state.mouse=tree;state.flight={heading:null,steps:0};state.turn=3;state.prey!.find(p=>p.kind==='owl')!.falconWatch=tree;
  state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();expect(decodeSave(JSON.stringify(state))).toEqual(state);
  state.seen=state.seen.filter(k=>k!==key(tree));expect(level.tiles[tree.y][tree.x]).toBe('tree');expect(decodeSave(JSON.stringify(state))).toBeNull();
 });
});
