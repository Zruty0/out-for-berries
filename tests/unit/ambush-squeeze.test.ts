import { describe, expect, it } from 'vitest';
import { act, createEngine, key, levelOf, newGame, planSnakes, nearbyThreat, rustles, visibleAnimal, visibleTiles } from '../../src/game/engine';
import { ambushDuration } from '../../src/game/snake-ambush';
import { decodeSave } from '../../src/game/storage';
import { soundForAction } from '../../src/sounds';
import { planFalcons, moveFalcons } from '../../src/game/falcon';
import type { Level, Species } from '../../src/game/types';
import { ambushScene, squeezeScene } from '../mechanics-scenes';
const wait={type:'wait'} as const;
function arena(species:Species='mouse'){
  const level:Level={id:'arena',name:'Arena',subtitle:'',intro:'',width:12,height:12,start:{x:2,y:4},exits:[{x:1,y:0}],food:[],beetles:[],prey:[],
    tiles:Array.from({length:12},(_,y)=>Array.from({length:12},(_,x)=>!x||!y||x===11||y===11?'rock':'ground')),
    snakes:species==='mouse'?[{id:'snake',start:{x:4,y:4},patrol:[{x:4,y:4},{x:2,y:4}]}]:[]};
  level.tiles[0][1]='exit';level.tiles[4][4]='grass';
  const engine=createEngine({mouse:[level],snake:[level],squirrel:[level],fox:[level],owl:[level]});
  return {level,engine,start:()=>engine.newGame(species)};
}
describe('NPC Snake Ambush',()=>{
  it('hides for deterministic 3–7 turns: first-turn rustle, then no continuing marker or warning',()=>{
    const {state}=ambushScene(),copy=structuredClone(state);
    const plans=planSnakes(state);expect(plans[0].ambush?.action).toBe('hide');expect(state).toEqual(copy);
    const hidden=act(state,wait).state,a=hidden.snakes[0].ambush!;
    expect(a.start).toBe(1);expect(a.end-a.start).toBeGreaterThanOrEqual(3);expect(a.end-a.start).toBeLessThanOrEqual(7);
    expect(visibleTiles(hidden).has(key(hidden.snakes[0]))).toBe(true);expect(visibleAnimal(hidden,hidden.snakes[0])).toBe(false);expect(rustles(hidden)).toEqual([{x:hidden.snakes[0].x,y:hidden.snakes[0].y}]);expect(nearbyThreat(hidden)).toBe(true);
    const next=act(hidden,wait).state;expect(rustles(next)).toEqual([]);expect(nearbyThreat(next)).toBe(false);
    const later=act(next,wait).state;expect(rustles(later)).toEqual([]);expect(visibleAnimal(later,later.snakes[0])).toBe(false);
    expect(act(state,wait).state).toEqual(hidden);expect(decodeSave(JSON.stringify(hidden))).toEqual(hidden);
    expect(act(decodeSave(JSON.stringify(hidden))!,wait).state).toEqual(next);
    expect(new Set(Array.from({length:100},(_,i)=>ambushDuration('snake',i,'arena')))).toEqual(new Set([3,4,5,6,7]));
  });
  it('does not replay an unseen hiding event when the concealed tile enters view later',()=>{
    const {engine,start}=arena();const original=start();original.mouse={x:8,y:4};
    const hidden=engine.act(original,wait).state;expect(hidden.snakes[0].ambush?.start).toBe(1);
    expect(engine.visibleTiles(hidden).has(key(hidden.snakes[0]))).toBe(false);expect(engine.rustles(hidden)).toEqual([]);
    const later=engine.act(hidden,{type:'move',dx:-1,dy:0}).state;
    expect(engine.visibleTiles(later).has(key(later.snakes[0]))).toBe(true);
    expect(engine.visibleAnimal(later,later.snakes[0])).toBe(false);expect(engine.rustles(later)).toEqual([]);
  });
  it('cardinal approach discovers safely even after a rustle; the following ambush can strike on a slow/rest turn',()=>{
    const {state,dx,dy}=ambushScene();let s=act(act(state,wait).state,wait).state;
    expect(visibleAnimal(s,s.snakes[0])).toBe(false);s=act(s,{type:'move',dx,dy}).state;
    expect(s.status).toBe('playing');expect(s.snakes[0].ambush?.discovered).toBe(true);expect(rustles(s)).toEqual([]);
    expect(planSnakes(s)[0]).toMatchObject({ambush:{action:'strike'},resting:false,to:s.mouse});
    expect(act(decodeSave(JSON.stringify(s))!,wait).state.status).toBe('caught');
  });
  for(const [dx,dy] of [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]])it(`player discovery includes neighboring offset ${dx},${dy}`,()=>{
    const {engine,start}=arena();const s=start();s.turn=1;s.snakes[0].ambush={start:1,end:8,discovered:false};
    s.mouse={x:4+(dx?2*dx:0),y:4+(dx?dy:2*dy)};
    expect(engine.visibleAnimal(s,s.snakes[0])).toBe(false);
    const result=engine.act(s,{type:'move',dx:dx?-dx:0,dy:dx?0:-dy});
    expect(result.accepted).toBe(true);expect(result.state.status).toBe('playing');expect(result.state.snakes[0].ambush?.discovered).toBe(true);
    expect(engine.visibleAnimal(result.state,result.state.snakes[0])).toBe(true);
  });
  it('finishes its timer, breaks cover and takes an ordinary turn before it may rearm',()=>{
    const {engine,start}=arena();let s=start();s.turn=3;s.snakes[0].ambush={start:1,end:4,discovered:false};
    expect(engine.planSnakes(s)[0].ambush?.action).toBe('wake');s=engine.act(s,wait).state;
    expect(s.snakes[0].ambush).toBeUndefined();expect(s.snakes[0].ambushReadyTurn).toBe(6);
    expect(engine.planSnakes(s)[0].ambush).toBeUndefined();
  });
  it('never retargets a committed strike after the player dodges',()=>{
    const {state,dx,dy}=ambushScene();let s=act(act(state,wait).state,wait).state;s=act(s,{type:'move',dx,dy}).state;
    const target=planSnakes(s)[0].to;const next=act(s,{type:'move',dx:-dx,dy:-dy}).state;
    expect(next.status).toBe('playing');expect({x:next.snakes[0].x,y:next.snakes[0].y}).toEqual(target);expect(next.snakes[0].ambush).toBeUndefined();
  });
  it('starts only on grass with visible distant prey and leaves the playable Snake unchanged',()=>{
    const {level,engine,start}=arena();level.tiles[4][4]='ground';expect(engine.planSnakes(start())[0].ambush).toBeUndefined();
    level.tiles[4][4]='grass';level.tiles[4][3]='tree';expect(engine.planSnakes(start())[0].ambush).toBeUndefined();
    const snake=newGame('snake');expect(snake.stillTurns).toBe(0);expect(act(act(snake,wait).state,wait).state.stillTurns).toBe(2);
  });
  it('invalid actions, planning and redraw data do not advance or reroll the timer',()=>{
    const s=act(ambushScene().state,wait).state,before=structuredClone(s);
    expect(act(s,{type:'move',dx:7,dy:0})).toEqual({accepted:false,state:s});
    for(let i=0;i<10;i++){planSnakes(s);visibleTiles(s);rustles(s);}expect(s).toEqual(before);
  });
  it('Owl-mode snakes hide, catch oblivious NPC mice on rest turns and preserve inventory via delayed returns',()=>{
    const {level,engine,start}=arena('owl');level.start={x:1,y:8};
    level.prey=[{id:'snake',kind:'snake',x:4,y:4},{id:'mouse',kind:'mouse',x:6,y:4}];
    level.tiles[3][6]='rock';level.tiles[4][7]='rock';level.tiles[5][6]='rock';
    const original=start();original.turn=1;expect(engine.planPrey(original).find(p=>p.id==='snake')?.ambush?.action).toBe('hide');
    const hidden=engine.act(original,wait).state;
    expect(hidden.prey?.find(p=>p.id==='snake')?.ambush?.discovered).toBe(false);
    expect(hidden.prey?.find(p=>p.id==='mouse')).toMatchObject({x:6,y:4}); // Its earlier visible-threat decision remains committed.
    const approached=engine.act(hidden,wait).state;
    expect(approached.prey?.find(p=>p.id==='mouse')).toMatchObject({x:5,y:4}); // Now oblivious to the concealed snake.
    const strike=engine.planPrey(approached).find(p=>p.id==='snake')!;expect(strike).toMatchObject({ambush:{action:'strike'},to:{x:5,y:4}});
    const eaten=engine.act(approached,wait).state;
    expect(eaten.prey).toHaveLength(1);expect(eaten.preyReturns).toEqual([{id:'mouse',kind:'mouse',readyTurn:7}]);
    expect(eaten.levelScore).toBe(0);expect(eaten.tally.mouse??0).toBe(0);expect(soundForAction(hidden,eaten,wait)).toBeNull();
    expect(eaten.prey![0]).toMatchObject({kind:'snake',x:5,y:4});expect(eaten.prey![0].ambush).toBeUndefined();
  });
  it('Owl detects its concealed prey only on approach; neither rustles nor hidden prey leak Swoop targets',()=>{
    const {state,snakeId,dx,dy}=ambushScene('owl'),s=state.prey!.find(p=>p.id===snakeId)!;
    expect(visibleAnimal(state,s)).toBe(false);expect(rustles(state)).toEqual([{x:s.x,y:s.y}]);
    expect(act(state,{type:'swoop',dx:2*dx,dy:2*dy}).accepted).toBe(false);
    const approached=act(state,{type:'move',dx,dy}).state;
    expect(visibleAnimal(approached,approached.prey!.find(p=>p.id===snakeId)!)).toBe(true);
    expect(decodeSave(JSON.stringify(approached))).toEqual(approached);
  });
  it('NPC falcons cannot see, eat or land on concealed snakes, even after player-only discovery',()=>{
    const {level,engine}=arena('owl');level.start={x:8,y:8};
    level.snakes=[{id:'falcon',kind:'falcon',start:{x:2,y:4},patrol:[{x:2,y:4},{x:7,y:4}]}];
    level.tiles[4][3]='grass';level.prey=[{id:'snake',kind:'snake',x:3,y:4},{id:'mouse',kind:'mouse',x:4,y:4}];
    const s=engine.newGame('owl');s.turn=1;s.prey![0].ambush={start:1,end:8,discovered:true};s.snakes[0].heading={x:1,y:0};s.snakes[0].flightSteps=1;
    const plans=planFalcons(s,level);expect(plans[0].to).not.toEqual({x:3,y:4});
    moveFalcons(s,level,plans,new Set(['falcon']));expect(s.prey?.some(p=>p.id==='snake')).toBe(true);
    expect(s.prey?.some(p=>p.x===s.snakes[0].x&&p.y===s.snakes[0].y)).toBe(false);
  });
  it('persists a real Owl-mode snake meal, returns the same mouse safely, and does not duplicate inventory',()=>{
    const {state,dx,dy,snakeId}=ambushScene('owl'),snake=state.prey!.find(p=>p.id===snakeId)!,mouse=state.prey!.find(p=>p.kind==='mouse')!;
    mouse.x=snake.x-dx;mouse.y=snake.y-dy;state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();
    expect(decodeSave(JSON.stringify(state))).toEqual(state);
    let s=act(state,wait).state;expect(s.preyReturns).toEqual([{id:mouse.id,kind:'mouse',readyTurn:5}]);
    expect(soundForAction(state,s,wait)).toBeNull();s=decodeSave(JSON.stringify(s))!;expect(s).not.toBeNull();
    while(s.turn<5)s=act(s,wait).state;
    const returned=s.prey!.find(p=>p.id===mouse.id)!;expect(returned).toBeDefined();expect(visibleTiles(s).has(key(returned))).toBe(false);
    expect(s.preyReturns?.some(p=>p.id===mouse.id)??false).toBe(false);expect(decodeSave(JSON.stringify(s))).toEqual(s);
    expect(s.prey!.length+(s.preyReturns?.length??0)).toBe(state.prey!.length);
  });
  it('a player pickup cancels the obsolete NPC meal and an eaten ambusher cannot execute its old plan',()=>{
    for(const eatSnake of [false,true]){
      const {state,dx,dy,snakeId}=ambushScene('owl'),snake=state.prey!.find(p=>p.id===snakeId)!,mouse=state.prey!.find(p=>p.kind==='mouse')!;
      mouse.x=snake.x-dx;mouse.y=snake.y-dy;
      if(eatSnake){state.mouse={x:snake.x+dx,y:snake.y+dy};snake.ambush!.discovered=true;}
      const next=act(state,{type:'move',dx:eatSnake?-dx:dx,dy:eatSnake?-dy:dy}).state;
      expect(next.status).toBe('playing');expect(next.preyReturns).toBeUndefined();
      expect(next.tally[eatSnake?'snake':'mouse']).toBe(1);
      expect(next.prey!.some(p=>p.id===(eatSnake?mouse.id:snakeId))).toBe(true);
      expect(new Set([next.mouse,...next.prey!,...next.snakes].map(key)).size).toBe(1+next.prey!.length+next.snakes.length);
    }
  });
  it('migrates newly detected adjacent snakes in old saves without expanding other fog',()=>{
    const s=newGame(),level=levelOf(s);
    for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++)for(const [dx,dy] of [[1,1],[-1,1],[1,-1],[-1,-1]]){
      const p={x,y},q={x:x+dx,y:y+dy};
      if(!level.tiles[q.y]||!['ground','grass'].includes(level.tiles[y][x])||!['ground','grass'].includes(level.tiles[q.y][q.x]))continue;
      if(s.beetles.some(b=>key(b)===key(p)||key(b)===key(q)))continue;
      s.mouse=p;s.snakes[0].x=q.x;s.snakes[0].y=q.y;
      if(createEngine().lineOfSight(level,p,q)||createEngine().squeezePeek(s,q))continue;
      s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();const old=structuredClone(s);old.seen=old.seen.filter(k=>k!==key(q));
      expect(decodeSave(JSON.stringify(old))).toEqual(s);return;
    }
    throw Error('No adjacent occluded snake fixture');
  });
  it('validates ambush role, duration, terrain and cooldown, while accepting old saves',()=>{
    const state=act(ambushScene().state,wait).state;
    for(const change of [(s:typeof state)=>{s.snakes[0].ambush!.end+=10;},(s:typeof state)=>{s.snakes[0].ambush!.start=s.turn+1;},
      (s:typeof state)=>{s.snakes[0].ambushReadyTurn=3;},(s:typeof state)=>{s.snakes[0].x=s.mouse.x;s.snakes[0].y=s.mouse.y;}]){
      const s=structuredClone(state);change(s);expect(decodeSave(JSON.stringify(s))).toBeNull();
    }
    const raccoon=newGame('snake');raccoon.turn=1;raccoon.snakes[0].ambush={start:1,end:4,discovered:false};expect(decodeSave(JSON.stringify(raccoon))).toBeNull();
    expect(decodeSave(JSON.stringify(newGame()))).not.toBeNull();
    const caught=act(act(state,wait).state,{type:'move',dx:ambushScene().dx,dy:ambushScene().dy}).state;
    const dead=act(caught,wait).state;expect(act(dead,{type:'retry'}).state.snakes.every(p=>!p.ambush&&!p.ambushReadyTurn)).toBe(true);
  });
});
describe('Mouse Squeeze',()=>{
  for(const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1]])it(`peeks and moves through the ${dx},${dy} rock corner in one accepted turn`,()=>{
    const {level,engine,start}=arena();level.snakes=[];level.start={x:5,y:5};level.tiles[5+dy][5]='rock';level.tiles[5][5+dx]='rock';
    const s=start(),target={x:5+dx,y:5+dy};expect(engine.lineOfSight(level,s.mouse,target)).toBe(false);
    expect(engine.visibleTiles(s).has(key(target))).toBe(true);expect(engine.visibleTiles(s).has(key({x:5+2*dx,y:5+2*dy}))).toBe(false);
    expect(engine.canMove(s,dx,dy)).toBe(true);const next=engine.act(s,{type:'move',dx,dy});
    expect(next.accepted).toBe(true);expect(next.state.mouse).toEqual(target);expect(next.state.turn).toBe(1);
  });
  it('reveals a blocked diagonal but gives no move; rejects trees, single rocks and arbitrary diagonal/far movement',()=>{
    const {level,engine,start}=arena();level.snakes=[];level.start={x:5,y:5};level.tiles[4][5]='rock';level.tiles[5][6]='rock';level.tiles[4][6]='rock';let s=start();
    expect(engine.visibleTiles(s).has('6,4')).toBe(true);expect(engine.canMove(s,1,-1)).toBe(false);
    level.tiles[4][6]='ground';level.tiles[5][6]='tree';s=start();expect(engine.canMove(s,1,-1)).toBe(false);expect(engine.visibleTiles(s).has('6,4')).toBe(false);
    level.tiles[5][6]='ground';expect(engine.canMove(s,1,-1)).toBe(false);expect(engine.canMove(s,2,-2)).toBe(false);
    const invalid=engine.act(s,{type:'move',dx:1,dy:-1});expect(invalid.accepted).toBe(false);expect(invalid.state).toBe(s);
  });
  for(const species of ['snake','squirrel','fox','owl'] as const)it(`${species} does not gain diagonal ground movement`,()=>{
    const {level,engine,start}=arena(species);level.start={x:5,y:5};level.tiles[4][5]='rock';level.tiles[5][6]='rock';expect(engine.canMove(start(),1,-1)).toBe(false);
  });
  it('can collect food and reach the final exit; a peeked predator is already a known lethal threat',()=>{
    const {level,engine,start}=arena();level.start={x:5,y:5};level.tiles[4][5]='rock';level.tiles[5][6]='rock';level.food=[{id:'berry',kind:'berry',x:6,y:4}];level.snakes=[];
    const food=engine.act(start(),{type:'move',dx:1,dy:-1}).state;expect(food.levelScore).toBeGreaterThan(0);expect(food.food).toHaveLength(0);
    level.tiles[4][6]='exit';level.exits.push({x:6,y:4});expect(engine.act(start(),{type:'move',dx:1,dy:-1}).state.status).toBe('won');
    level.tiles[4][6]='ground';level.snakes=[{id:'snake',start:{x:6,y:4},patrol:[{x:6,y:4},{x:7,y:4}]}];
    expect(engine.visibleAnimal(start(),start().snakes[0])).toBe(true);expect(engine.act(start(),{type:'move',dx:1,dy:-1}).state.status).toBe('caught');
  });
  it('migrates only newly visible corner peeks in old saves and preserves reload after a squeeze',()=>{
    const {state,target,dx,dy}=squeezeScene(),old=structuredClone(state);old.seen=old.seen.filter(k=>k!==key(target));
    expect(decodeSave(JSON.stringify(old))).toEqual(state);
    const next=act(state,{type:'move',dx,dy}).state;expect(decodeSave(JSON.stringify(next))).toEqual(next);
    const bad=structuredClone(state);bad.seen=bad.seen.filter(k=>k!==key(state.mouse));expect(decodeSave(JSON.stringify(bad))).toBeNull();
  });
});
