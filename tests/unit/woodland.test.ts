import { describe,it,expect } from 'vitest';
import { random } from '../../src/calibration/random';
import { createEngine, newGame, act, totalScore, strikeTargets, playerPassable } from '../../src/game/engine';
import { key } from '../../src/game/geometry';
import { decodeSave, recordBest, unlockedLevel } from '../../src/game/storage';
import { directScoreCeiling } from '../../src/game/scoring';
import { maximumScore } from '../../src/game/awards';
import { prepareTrip } from '../../src/game/prepare-trip';
import { generateWoodlandTrip, generateWoodland } from '../../src/game/woodland-generator';
import { certifyTrip } from '../../src/calibration/direct-viability';
import { planFalcons, moveFalcons } from '../../src/game/woodland-hunting';
import type { Action, Level, Species } from '../../src/game/types';

function fixture(species:Species) {
  const level:Level={id:'test',name:'Test',subtitle:'',intro:'',width:12,height:12,start:{x:4,y:7},exits:[{x:4,y:0}],food:[],beetles:[],prey:[],snakes:[],
    tiles:Array.from({length:12},(_,y)=>Array.from({length:12},(_,x)=>!x||!y||x===11||y===11?'rock':'ground'))};
  level.tiles[0][4]='exit';
  const engine=createEngine({mouse:[level],snake:[level],squirrel:[level],fox:[level],owl:[level]});
  return {level,engine,start:()=>engine.newGame(species)};
}
describe('squirrel refuge and predators',()=>{
  it('climbing resolves before an adjacent fox capture, then the fox leaves; ground hiding is unavailable',()=>{
    const {level,engine,start}=fixture('squirrel');level.tiles[7][4]='tree';
    level.snakes=[{id:'fox',kind:'fox',start:{x:3,y:7},patrol:[{x:3,y:7},{x:1,y:1}]}];
    let state=start();state.snakes[0].lastSeen={...state.mouse};
    expect(engine.planSnakes(state)[0].to).toEqual(state.mouse);
    const up=engine.act(state,{type:'climb'});expect(up.accepted).toBe(true);state=up.state;
    expect(state).toMatchObject({status:'playing',climbed:true,turn:1});
    expect(state.snakes[0]).toMatchObject({lastSeen:null,alert:false,x:3,y:7});
    expect(engine.act(state,{type:'move',dx:1,dy:0}).accepted).toBe(false);
    expect(engine.act(state,{type:'hide'}).accepted).toBe(false);
    state=engine.act(state,{type:'wait'}).state;expect(state.snakes[0]).not.toMatchObject({x:3,y:7});
    state=engine.act(state,{type:'descend'}).state;expect(state).toMatchObject({climbed:false,turn:3});
  });
  it('climbed sight ignores intervening rocks and trees but owl capture still works',()=>{
    const {level,engine,start}=fixture('squirrel');level.tiles[7][4]='tree';level.tiles[6][4]='rock';level.tiles[5][4]='tree';
    let state=start();expect(engine.visibleTiles(state).has('4,3')).toBe(false);
    state=engine.act(state,{type:'climb'}).state;expect(engine.visibleTiles(state).has('4,2')).toBe(true);
    level.snakes=[{id:'owl',kind:'owl',start:{x:4,y:6},patrol:[{x:4,y:6},{x:8,y:1}]}];
    state=start();state=engine.act(state,{type:'climb'}).state;expect(state.status).toBe('caught');
  });
  it('fox pursuit does not expire at one or two squares behind cover and never rests every fourth turn',()=>{
    const {level,engine,start}=fixture('squirrel');level.snakes=[{id:'fox',kind:'fox',start:{x:2,y:7},patrol:[{x:2,y:7},{x:9,y:1}]}];
    level.tiles[7][3]='rock';const state=start();state.turn=3;state.snakes[0].lastSeen={...state.mouse};state.snakes[0].searchTurns=0;
    const plan=engine.planSnakes(state)[0];expect(plan.seesMouse).toBe(true);expect(plan.resting).toBe(false);expect(plan.to).not.toBeNull();
  });
});
describe('fox and owl hunting',()=>{
  it('Listen locates grounded prey without revealing terrain or climbed squirrels, then clears',()=>{
    const {level,engine,start}=fixture('fox');level.tiles[2][8]='tree';
    level.prey=[{id:'m',kind:'mouse',x:8,y:4},{id:'s',kind:'squirrel',x:8,y:2,climbed:true}];
    const state=start(),next=engine.act(state,{type:'listen'}).state;
    expect(next.turn).toBe(1);expect(next.heard).toHaveLength(1);expect(next.heard![0]).toEqual({x:next.prey![0].x,y:next.prey![0].y});
    expect(next.seen).toEqual(state.seen);expect(engine.act(next,{type:'wait'}).state.heard).toBeUndefined();
  });
  it('grounded squirrels can climb away from a player fox; the fox cannot enter their refuge',()=>{
    const {level,engine,start}=fixture('fox');level.tiles[7][6]='tree';level.prey=[{id:'s',kind:'squirrel',x:6,y:7,climbed:false}];
    let s=engine.act(start(),{type:'wait'}).state;expect(s.prey![0].climbed).toBe(true);
    s.mouse={x:5,y:7};expect(engine.act(s,{type:'move',dx:1,dy:0}).accepted).toBe(false);
  });
  it('owl sees and swoops across rock only when prey is unaware; adjacent detection ignores obstacles',()=>{
    const {level,engine,start}=fixture('owl');level.tiles[7][5]='rock';level.prey=[{id:'m',kind:'mouse',x:6,y:7}];
    const s=start();expect(engine.visibleTiles(s).has('6,7')).toBe(true);
    expect(engine.preySeesPlayer(s,s.prey![0])).toBe(false);expect(engine.swoopPath(s,2,0)).toHaveLength(2);
    const next=engine.act(s,{type:'swoop',dx:2,dy:0});expect(next.accepted).toBe(true);expect(next.state.levelScore).toBe(30);expect(next.state.prey).toHaveLength(0);
    s.mouse={x:5,y:7};expect(engine.preySeesPlayer(s,s.prey![0])).toBe(true);
    expect(engine.swoopPath(s,0,-2)).toBeNull();expect(engine.act(s,{type:'hide'}).accepted).toBe(false);
  });
  it('owl prey gets extra movement every fourth turn; committed paths brake for the player',()=>{
    const {level,engine,start}=fixture('owl');level.prey=[{id:'m',kind:'mouse',x:6,y:7}];
    const s=start();s.turn=3;const plan=engine.planPrey(s)[0];expect(plan.path).toHaveLength(2);
    const next=engine.act(s,{type:'move',dx:1,dy:0}).state;
    expect(next.prey!.some(p=>key(p)===key(next.mouse))).toBe(false);
  });
});
describe('falcon committed passes',()=>{
  it('previews the entire forward fan; trees override fan capture',()=>{
    const {level,engine,start}=fixture('owl');level.start={x:6,y:5};
    level.snakes=[{id:'f',kind:'falcon',start:{x:2,y:4},patrol:[{x:2,y:4},{x:9,y:4}]}];
    let s=start();s.snakes[0].heading={x:1,y:0};
    expect(engine.planSnakes(s)[0].danger).toContainEqual({x:6,y:5});
    expect(engine.act(s,{type:'wait'}).state.status).toBe('caught');
    level.tiles[5][6]='tree';s=start();s.snakes[0].heading={x:1,y:0};
    expect(engine.act(s,{type:'wait'}).state.status).toBe('playing');
  });
  it('does not bend a committed attack toward an offset target mid-pass',()=>{
    const {level,start}=fixture('owl');level.start={x:6,y:5};
    level.snakes=[{id:'f',kind:'falcon',start:{x:2,y:2},patrol:[{x:2,y:2},{x:9,y:2}]}];
    const s=start();s.snakes[0].heading={x:1,y:0};
    const plans=planFalcons(s,level);s.mouse={x:9,y:9};moveFalcons(s,level,plans);
    expect(s.snakes[0].lastSeen).toEqual({x:6,y:5});
    const next=planFalcons(s,level)[0];expect(next.heading).toEqual({x:1,y:0});expect(next.braking).toBe(false);
  });
  it('brakes before changing direction and flies on for two turns after a missed pass',()=>{
    const {level,start}=fixture('owl');level.start={x:4,y:2};
    level.snakes=[{id:'f',kind:'falcon',start:{x:4,y:4},patrol:[{x:4,y:4},{x:9,y:4}]}];
    const s=start();s.snakes[0].heading={x:1,y:0};
    let plans=planFalcons(s,level);expect(plans[0].braking).toBe(true);expect(plans[0].to).toBeNull();
    moveFalcons(s,level,plans);plans=planFalcons(s,level);expect(plans[0].heading).toEqual({x:0,y:-1});
    s.mouse={x:8,y:8};moveFalcons(s,level,plans);expect(s.snakes[0].flyOn).toBe(2);
    for(const remaining of [1,0]){plans=planFalcons(s,level);expect(plans[0].heading).toEqual({x:0,y:-1});moveFalcons(s,level,plans);expect(s.snakes[0].flyOn).toBe(remaining);}
    expect(planFalcons(s,level)[0].braking).toBe(true);
  });
});
describe('versioned woodland construction and persistence',()=>{
  for(const species of ['mouse','snake','squirrel','fox','owl'] as const) it(species+' constructs ascending trips with exactly two tree species, usable saves and final-only scoring',()=>{
    for(const difficulty of [1,5,15]){
      const trip=prepareTrip({species,difficulty,baseSeed:73001227+difficulty,exclude:[]});
      const maps=generateWoodlandTrip(species,difficulty,trip.seeds), proof=certifyTrip(maps,trip);
      expect(proof.status).toBe('survived');expect(new Set(maps.flatMap(m=>Object.values(m.level.treeKinds!))).size).toBe(2);
      expect(maps.map(m=>m.difficulty)).toEqual([difficulty,difficulty+1,difficulty+2]);
      let state=newGame(species,trip);expect(decodeSave(JSON.stringify(state))).toEqual(state);
      expect(maximumScore(state)).toBeCloseTo(directScoreCeiling(species,difficulty),8);
      for(const action of proof.actions){
        state=act(state,action).state;expect(decodeSave(JSON.stringify(state))).toEqual(state);
        if(state.status==='between')expect(totalScore(state)).toBe(state.completed.reduce((n,r)=>n+r.score,0));
      }
      expect(state.status).toBe('won');const data=new Map<string,string>(),store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}};
      recordBest(store,state);expect(unlockedLevel(store,species)).toBe(difficulty+1);
    }
  },60000);
  for (const species of ['squirrel','fox','owl'] as const) it(species+' random action/retry sequences keep valid saves and occupancy',()=>{
    const rng=random(88271227);
    for (let seed=0;seed<12;seed++){
      let state=newGame(species,prepareTrip({species,difficulty:1+seed%6,baseSeed:58271227+seed*997,exclude:[]}));
      for(let turn=0;turn<70;turn++){
        const choices:Action[]=[{type:'wait'}];
        if(state.status==='caught')choices.splice(0,1,{type:'retry'});
        else if(state.status==='between')choices.splice(0,1,{type:'continue'});
        else if(state.status==='won')break;
        else{
          for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]])if(playerPassable(state,{x:state.mouse.x+dx,y:state.mouse.y+dy}))choices.push({type:'move',dx,dy});
          if(species==='squirrel')choices.push({type:state.climbed?'descend':'climb'});
          if(species==='fox')choices.push({type:'listen'},{type:'hide'});
          if(species==='owl')for(const p of strikeTargets(state))choices.push({type:'swoop',dx:p.x-state.mouse.x,dy:p.y-state.mouse.y});
        }
        state=act(state,choices[Math.floor(rng()*choices.length)]).state;
        expect(decodeSave(JSON.stringify(state)),species+' seed '+seed+' turn '+turn).toEqual(state);
      }
    }
  },60000);
  for (const species of ['mouse','snake','squirrel','fox','owl'] as const) it(species+' supports the final 98/99/100 trip and ceiling',()=>{
    const trip=prepareTrip({species,difficulty:98,baseSeed:61271227,exclude:[]}), state=newGame(species,trip);
    expect(decodeSave(JSON.stringify(state))).toEqual(state);
    expect(maximumScore(state)).toBeCloseTo(directScoreCeiling(species,98),7);
    expect(certifyTrip(generateWoodlandTrip(species,98,trip.seeds),trip).status).toBe('survived');
  },60000);
  it('level themes control tree/rock counts across seeds, not random density changes',()=>{
    for(const d of [1,2,3,4,5]) {
      const maps=[1,71,901].map(seed=>generateWoodland('mouse',d,seed));
      expect(new Set(maps.map(m=>m.level.tiles.flat().filter(t=>t==='tree').length)).size).toBe(1);
      expect(new Set(maps.map(m=>m.level.tiles.flat().filter(t=>t==='rock').length)).size).toBe(1);
    }
  });
  it('climbed and flight state round-trip; invalid species, refuge and flight metadata are rejected',()=>{
    for(const species of ['squirrel','fox','owl'] as const){
      const trip=prepareTrip({species,difficulty:1,baseSeed:47111,exclude:[]});let s=newGame(species,trip);
      if(species==='squirrel')s=act(s,{type:'climb'}).state;
      if(species==='fox')s=act(s,{type:'listen'}).state;
      if(species==='owl')s=act(s,{type:'wait'}).state;
      expect(decodeSave(JSON.stringify(s))).toEqual(s);
      expect(decodeSave(JSON.stringify({...s,trip:{...trip,version:2}}))).toBeNull();
    }
    const s=newGame('owl');s.snakes[0].heading={x:2,y:0};expect(decodeSave(JSON.stringify(s))).toBeNull();
  });
});
