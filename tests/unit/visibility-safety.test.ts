import { describe, expect, it } from 'vitest';
import { createEngine, type SnakePlan } from '../../src/game/engine';
import { key, same } from '../../src/game/geometry';
import { moveFalcons } from '../../src/game/falcon';
import type { Level, PredatorKind, Species } from '../../src/game/types';

function fixture(species:Species='mouse',kind?:PredatorKind,historicalPlaytest=false){
  const level:Level={id:'encounter',name:'Encounter',subtitle:'',intro:'',width:12,height:12,start:{x:4,y:7},exits:[{x:1,y:0}],food:[],beetles:[],prey:[],
    tiles:Array.from({length:12},(_,y)=>Array.from({length:12},(_,x)=>!x||!y||x===11||y===11?'rock':'ground')),
    snakes:[{id:'hunter',start:{x:6,y:7},patrol:[{x:6,y:7},{x:5,y:7}],...(kind?{kind}:{})}]};
  level.tiles[0][1]='exit';level.tiles[7][5]='tree';
  const engine=createEngine({mouse:[level],snake:[level],squirrel:[level],fox:[level],owl:[level]},{historicalPlaytest});
  const start=()=>{const s=engine.newGame(species);s.snakes[0].lastSeen={x:5,y:7};s.snakes[0].searchTurns=4;s.snakes[0].alert=true;return s;};
  return {level,engine,start};
}
const modes:[Species,PredatorKind?][]=[['mouse'],['snake'],['fox','wolf'],['squirrel','fox'],['squirrel','owl']];
describe('capture requires visibility before the action',()=>{
  for(const [species,kind] of modes){
    it(`${species}/${kind??'legacy'} stops an unseen hunter and allows a response before next-turn capture`,()=>{
      const {engine,start}=fixture(species,kind),before=start();
      expect(engine.visibleTiles(before).has(key(before.snakes[0]))).toBe(false);
      expect(engine.planSnakes(before)[0].to).toEqual({x:5,y:7});
      const next=engine.act(before,{type:'move',dx:1,dy:0});
      expect(next.accepted).toBe(true);expect(next.state.status).toBe('playing');expect(next.state.turn).toBe(1);
      expect(next.state.mouse).toEqual({x:5,y:7});expect(next.state.snakes[0]).toMatchObject({x:6,y:7});
      expect(engine.visibleTiles(next.state).has(key(next.state.snakes[0]))).toBe(true);
      const response=engine.act(next.state,{type:'wait'}).state;
      if(species==='mouse'){expect(response.status).toBe('playing');expect(engine.act(response,{type:'wait'}).state.status).toBe('caught');}
      else expect(response.status).toBe('caught');
    });
    it(`${species}/${kind??'legacy'} still allows a previously visible hunter to capture immediately`,()=>{
      const {level,engine,start}=fixture(species,kind);level.tiles[7][5]='ground';const before=start();
      expect(engine.visibleTiles(before).has(key(before.snakes[0]))).toBe(true);
      expect(engine.act(before,{type:'move',dx:1,dy:0}).state.status).toBe('caught');
    });
  }
  it('remembered terrain and predator alert/pursuit do not count as player visibility',()=>{
    const {level,engine,start}=fixture(),s=start();
    s.seen=level.tiles.flatMap((row,y)=>row.map((_,x)=>key({x,y}))).sort();
    expect(s.seen).toContain(key(s.snakes[0]));expect(s.snakes[0].alert).toBe(true);
    expect(engine.visibleTiles(s).has(key(s.snakes[0]))).toBe(false);
    expect(engine.act(s,{type:'move',dx:1,dy:0}).state.status).toBe('playing');
  });
  it('one visible predator does not authorize another unseen predator',()=>{
    const {level,engine,start}=fixture();level.snakes.push({id:'visible',start:{x:4,y:5},patrol:[{x:4,y:5},{x:4,y:3}]});
    const s=start(),visible=engine.visibleTiles(s);expect(visible.has(key(s.snakes[1]))).toBe(true);expect(visible.has(key(s.snakes[0]))).toBe(false);
    expect(engine.act(s,{type:'move',dx:1,dy:0}).state.status).toBe('playing');
  });
  it('a stopped unseen leader also cancels a following predator rather than causing overlap',()=>{
    const {level,engine,start}=fixture();level.snakes.push({id:'follower',start:{x:7,y:7},patrol:[{x:7,y:7},{x:6,y:7}]});
    const s=start();s.snakes[1].lastSeen={x:6,y:7};s.snakes[1].searchTurns=4;
    expect(engine.planSnakes(s).map(p=>p.to)).toEqual([{x:5,y:7},{x:6,y:7}]);
    const next=engine.act(s,{type:'move',dx:1,dy:0}).state;
    expect(next.snakes.map(p=>({x:p.x,y:p.y}))).toEqual([{x:6,y:7},{x:7,y:7}]);
    expect(new Set([next.mouse,...next.snakes].map(key)).size).toBe(3);
  });
  it('a newly revealed fox can be escaped by climbing instead of taking the fatal next wait',()=>{
    const {engine,start}=fixture('squirrel','fox');let s=engine.act(start(),{type:'move',dx:1,dy:0}).state;
    s=engine.act(s,{type:'climb'}).state;expect(s.status).toBe('playing');expect(s.climbed).toBe(true);
  });
});
describe('blind bumps and multi-square player movement',()=>{
  it('stops a pounce before an unseen predator, without collecting food behind it',()=>{
    const {level,engine,start}=fixture('snake');level.food=[{id:'egg',kind:'egg',x:6,y:7}];
    const s=start();s.turn=2;s.stillTurns=2;
    const next=engine.act(s,{type:'pounce',dx:2,dy:0});
    expect(next.accepted).toBe(true);expect(next.state).toMatchObject({status:'playing',turn:3,stillTurns:0,mouse:{x:5,y:7},levelScore:0});
    expect(next.state.food).toHaveLength(1);expect(next.state.snakes[0]).toMatchObject({x:6,y:7});
    expect(engine.visibleTiles(next.state).has(key(next.state.snakes[0]))).toBe(true);
    expect(s.mouse).toEqual({x:4,y:7});expect(s.stillTurns).toBe(2);
  });
  for(const historical of [false,true])it(`single-tree diagonal hunter: ${historical?'historical blind bump':'visible and lethal'}`,()=>{
    const {level,engine,start}=fixture('snake',undefined,historical);level.food=[{id:'egg',kind:'egg',x:5,y:6}];
    level.snakes[0].start={x:5,y:6};const s=start();s.turn=2;s.stillTurns=2;s.facing='left';
    expect(engine.visibleTiles(s).has('5,6')).toBe(!historical);
    const next=engine.act(s,{type:'pounce',dx:1,dy:-1});
    expect(next.accepted).toBe(true);expect(next.state).toMatchObject({status:historical?'playing':'caught',turn:3,mouse:historical?{x:4,y:7}:{x:5,y:6},facing:historical?'left':'right',levelScore:0});
    expect(next.state.food).toHaveLength(1);expect(next.state.snakes.some(p=>same(p,next.state.mouse))).toBe(!historical);
  });
  it('bumping a visible predator remains fatal',()=>{
    const {level,engine,start}=fixture('snake');level.tiles[7][5]='ground';level.food=[{id:'egg',kind:'egg',x:6,y:7}];
    const s=start();s.turn=2;s.stillTurns=2;expect(engine.visibleTiles(s).has('6,7')).toBe(true);
    expect(engine.act(s,{type:'pounce',dx:2,dy:0}).state.status).toBe('caught');
  });
});
function falconFixture(playerX:number){
  const {level,engine}=fixture('owl','falcon');level.tiles[7][5]='ground';level.start={x:playerX,y:4};
  level.snakes[0].start={x:2,y:4};const state=engine.newGame('owl');state.snakes[0].heading={x:1,y:0};state.snakes[0].flightSteps=2;
  const plan:SnakePlan={id:'hunter',kind:'falcon',from:{x:2,y:4},to:{x:4,y:4},target:{...state.mouse},seesMouse:true,targetSeen:true,resting:false,spotting:false,
    path:[{x:3,y:4},{x:4,y:4}],heading:{x:1,y:0},braking:false};
  return {state,level,plan};
}
describe('falcon capture permissions cover flight and destination arcs',()=>{
  for(const x of [3,4])it(`an unobserved falcon stops before player occupancy at flight cell ${x}`,()=>{
    const {state,level,plan}=falconFixture(x);moveFalcons(state,level,[plan],new Set());
    expect(state.status).toBe('playing');expect(state.snakes[0].x).toBe(x-1);expect(same(state.mouse,state.snakes[0])).toBe(false);
    if(x===3)expect(state.snakes[0].flightSteps).toBe(2); // Forced hold is not a free stop/reset.
  });
  it('does not leave a cancelled flight perched on its transit tree',()=>{
    const {state,level,plan}=falconFixture(4);level.tiles[4][3]='tree';moveFalcons(state,level,[plan],new Set());
    expect(state.status).toBe('playing');expect(state.snakes[0]).toMatchObject({x:2,y:4,flightSteps:2});
  });
  it('suppresses an unseen destination-arc capture without redirecting it to another animal',()=>{
    const {state,level,plan}=falconFixture(5);state.prey=[{id:'mouse',kind:'mouse',x:5,y:3}];
    moveFalcons(state,level,[plan],new Set());expect(state.status).toBe('playing');expect(state.prey).toHaveLength(1);
    expect(state.preyReturns).toBeUndefined();
  });
  it('keeps observed falcons lethal and does not protect NPC prey from unseen falcons',()=>{
    const observed=falconFixture(5);moveFalcons(observed.state,observed.level,[observed.plan],new Set(['hunter']));
    expect(observed.state.status).toBe('caught');
    const unseen=falconFixture(8);unseen.state.prey=[{id:'mouse',kind:'mouse',x:4,y:4}];
    moveFalcons(unseen.state,unseen.level,[unseen.plan],new Set());expect(unseen.state.status).toBe('playing');
    expect(unseen.state.prey).toHaveLength(0);expect(unseen.state.preyReturns).toHaveLength(1);
  });
});
