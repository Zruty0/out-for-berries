import { describe, expect, it } from 'vitest';
import { createEngine, newGame, act, levelOf, visibleTiles } from '../../src/game/engine';
import { planFalcons, moveFalcons } from '../../src/game/falcon';
import { queuePreyReturn, returnPrey, PREY_RETURN_DELAY } from '../../src/game/prey-return';
import { decodeSave } from '../../src/game/storage';
import { maximumScore } from '../../src/game/awards';
import { key, squareDistance } from '../../src/game/geometry';
import { soundForAction } from '../../src/sounds';
import type { Level } from '../../src/game/types';
const E={x:1,y:0},SE={x:1,y:1},NE={x:1,y:-1};
function fixture(){
  const level:Level={id:'hunt',name:'Hunt',subtitle:'',intro:'',width:16,height:16,start:{x:8,y:6},exits:[{x:1,y:0}],food:[],beetles:[],prey:[],
    tiles:Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>!x||!y||x===15||y===15?'rock':'ground')),
    snakes:[{id:'f',kind:'falcon',start:{x:2,y:2},patrol:[{x:2,y:2},{x:12,y:2}]}]};
  level.tiles[0][1]='exit';
  const engine=createEngine({mouse:[level],snake:[level],owl:[level]});
  const state=engine.newGame('owl');state.snakes[0].heading=E;state.snakes[0].flightSteps=1;
  return {level,engine,state};
}
describe('falcon aiming and wildlife meals',()=>{
  it('flies EE then SE toward an offset owl instead of repeatedly preferring EE',()=>{
    const {level,state}=fixture();state.snakes[0].lastSeen={...state.mouse};
    let plans=planFalcons(state,level);expect(plans[0].path).toEqual([{x:3,y:2},{x:4,y:2}]);
    moveFalcons(state,level,plans);
    plans=planFalcons(state,level);expect(plans[0].path).toEqual([{x:5,y:3}]);expect(plans[0].heading).toEqual(SE);
  });
  it('refreshes a visible target rather than blindly steering toward its old location',()=>{
    const {level,state}=fixture();state.mouse={x:6,y:6};state.snakes[0].lastSeen={x:8,y:2};
    const plan=planFalcons(state,level)[0];expect(plan.target).toEqual(state.mouse);expect(plan.heading).toEqual(SE);
  });
  it('keeps a diagonal during fly-on instead of choosing a two-step bend just because it is longer',()=>{
    const {level,state}=fixture();Object.assign(state.snakes[0],{x:5,y:8,heading:NE,flightSteps:1,flyOn:2});
    const plan=planFalcons(state,level)[0];expect(plan.path).toEqual([{x:6,y:7}]);expect(plan.heading).toEqual(NE);
  });
  it('hunts another species, captures transit and landing prey, and does not award a player pickup',()=>{
    const {level,engine}=fixture();level.start={x:12,y:12};level.tiles[12][12]='tree';
    level.prey=[{id:'m',kind:'mouse',x:3,y:2},{id:'s',kind:'snake',x:4,y:2}];
    const state=engine.newGame('owl');state.snakes[0].heading=E;state.snakes[0].flightSteps=1;
    const next=engine.act(state,{type:'wait'}).state;
    expect(next.status).toBe('playing');expect(next.prey).toHaveLength(0);
    expect(next.preyReturns).toEqual([{id:'m',kind:'mouse',readyTurn:4},{id:'s',kind:'snake',readyTurn:4}]);
    expect(next.levelScore).toBe(0);expect(soundForAction(state,next,{type:'wait'})).toBeNull();
  });
  it('does not aim at unseen animals or retarget a committed arrow after player movement',()=>{
    const {level,state}=fixture();state.mouse={x:12,y:12};
    state.prey=[{id:'unseen',kind:'mouse',x:12,y:13}];
    const plans=planFalcons(state,level);expect(plans[0].targetSeen).toBe(false);expect(plans[0].target).toEqual({x:12,y:2});
    state.mouse={x:2,y:5};moveFalcons(state,level,plans);
    expect({x:state.snakes[0].x,y:state.snakes[0].y}).toEqual(plans[0].to);
  });
});
function pending(){
  const state=newGame('owl',{version:4,difficulty:1,seeds:[734111,734222,734333]});state.turn=5;
  const prey={...state.prey![0]},ceiling=maximumScore(state);
  expect(queuePreyReturn(state,prey.id)).toBe(true);
  expect(queuePreyReturn(state,prey.id)).toBe(false);
  return {state,prey,ceiling};
}
describe('delayed prey replacements and food conservation',()=>{
  it('returns the same species/identity after three accepted turns, off-screen, with reload determinism',()=>{
    const {state,prey,ceiling}=pending();let current=state;
    for(let n=1;n<=PREY_RETURN_DELAY;n++){
      const loaded=decodeSave(JSON.stringify(current));expect(loaded).toEqual(current);
      const next=act(current,{type:'wait'}).state;
      expect(act(loaded!,{type:'wait'}).state).toEqual(next);current=next;
      expect(current.levelScore).toBe(0);expect(maximumScore(current)).toBe(ceiling);
      expect(decodeSave(JSON.stringify(current))).toEqual(current);
      expect(current.prey!.some(p=>p.id===prey.id)).toBe(n===PREY_RETURN_DELAY);
    }
    const returned=current.prey!.find(p=>p.id===prey.id)!;expect(returned.kind).toBe(prey.kind);
    expect(visibleTiles(current).has(key(returned))).toBe(false);expect(squareDistance(returned,current.mouse)).toBeGreaterThan(5);
    expect(current.preyReturns).toBeUndefined();
    expect(new Set([...current.prey!,...current.snakes,current.mouse].map(key)).size).toBe(current.prey!.length+current.snakes.length+1);
  });
  it('does not advance replacements on rejected actions, and postpones when every site is visible',()=>{
    const {state,prey}=pending();expect(act(state,{type:'hide'})).toEqual({state,accepted:false});
    state.turn+=PREY_RETURN_DELAY;const level=levelOf(state),all=new Set(level.tiles.flatMap((row,y)=>row.map((_,x)=>key({x,y}))));
    returnPrey(state,level,all);expect(state.preyReturns).toHaveLength(1);expect(state.prey!.some(p=>p.id===prey.id)).toBe(false);
    returnPrey(state,level,visibleTiles(state));expect(state.preyReturns).toBeUndefined();
    expect(decodeSave(JSON.stringify(state))).toEqual(state);
  });
  it('rejects duplicate, mistyped, invented or invalid-timer pending prey without inflating inventory',()=>{
    const {state}=pending(),item=state.preyReturns![0];
    for(const replacement of [null,{},[item,item],[{...item,id:'invented'}],[{...item,kind:'falcon'}],[{...item,readyTurn:-1}],[{...item,readyTurn:8.5}],[{...item,readyTurn:9}]]){
      expect(decodeSave(JSON.stringify({...state,preyReturns:replacement}))).toBeNull();
    }
    expect(decodeSave(JSON.stringify({...state,preyReturns:[]}))).toBeNull();
    const live=state.prey![0];expect(decodeSave(JSON.stringify({...state,preyReturns:[{...item,id:live.id,kind:live.kind}]}))).toBeNull();
  });
  it('retry restores the original food inventory and clears the old replacement queue',()=>{
    const {state}=pending();state.status='caught';
    const next=act(state,{type:'retry'}).state;
    expect(next.preyReturns).toBeUndefined();expect(next.prey).toHaveLength(levelOf(next).prey!.length);
    expect(next.retries).toBe(1);expect(decodeSave(JSON.stringify(next))).toEqual(next);
  });
  it('completed receipts and free exits do not depend on waiting for pending prey',()=>{
    const {state}=pending(),level=levelOf(state);state.status='between';state.mouse={...level.exits[0]};
    state.completed=[{levelId:level.id,score:state.levelScore,food:{...state.tally},turns:state.turn}];
    state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();
    expect(decodeSave(JSON.stringify(state))).toEqual(state);
    const next=act(state,{type:'continue'}).state;
    expect(next.preyReturns).toBeUndefined();expect(next.completed).toEqual(state.completed);expect(next.levelIndex).toBe(1);
    expect(decodeSave(JSON.stringify(next))).toEqual(next);
  });
});
