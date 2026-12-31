import { describe,it,expect } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createEngine,newGame,act,levelOf,key,VALUES,FOOD_KINDS,totalScore,boundTargets } from '../../src/game/engine';
import { generateForageTrip,currentRabbitInventory as rabbitInventory } from '../../src/game/rabbit-forage';
import { generateEncounterTrip as generateMeadowTrip } from '../../src/game/encounter-generator';
import { PREDATOR_POOLS } from '../../src/game/encounter-rules';
import { foodPoints } from '../../src/game/food';
import { generateSqueezeWoodlandTrip } from '../../src/game/squeeze-generator';
import { generatedLevels } from '../../src/game/generated';
import { prepareTrip } from '../../src/game/prepare-trip';
import { certifyTrip } from '../../src/calibration/direct-viability';
import { predatorCount } from '../../src/game/woodland-population';
import { groundDistances } from '../../src/game/squeeze-generator';
import { decodeSave,recordBest,unlockedLevel,loadStar } from '../../src/game/storage';
import type { Store } from '../../src/game/storage';
import { directScoreCeiling,scoreMultiplier } from '../../src/game/scoring';
import { maximumScore,completionStar } from '../../src/game/awards';
import { FreshTrips,DIRECT_HISTORY_KEY } from '../../src/fresh-trips';
import type { DirectWorker } from '../../src/fresh-trips';
import type { DirectRequest,DirectReply } from '../../src/game/prepare-trip';
import { soundForAction } from '../../src/sounds';
import type { Action,Level,Species,Tile } from '../../src/game/types';

function arena(species:Species='rabbit'){
  const level:Level={id:'rabbit-arena',name:'Meadow',subtitle:'',intro:'',width:10,height:12,start:{x:3,y:7},exits:[{x:3,y:0}],food:[],beetles:[],snakes:[],
    tiles:Array.from({length:12},(_,y)=>Array.from({length:10},(_,x)=>x===0||x===9||y===0||y===11?'rock':'ground'))};
  level.tiles[0][3]='exit';
  const engine=createEngine({mouse:[level],snake:[level],squirrel:[level],fox:[level],owl:[level],rabbit:[level]});
  return {level,engine,start:()=>engine.newGame(species)};
}
const memory=():Store=>{const data=new Map<string,string>();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>{data.set(k,v);},removeItem:k=>{data.delete(k);}};};
const seeds=[734111,734222,734333];
describe('Rabbit Bound',()=>{
  for(const [dx,dy] of [[0,-2],[2,0],[0,2],[-2,0]])it('two clear cells in one turn '+dx+','+dy,()=>{
    const {engine,start}=arena(),s=start(),a:Action={type:'bound',dx,dy},r=engine.act(s,a);
    expect(r.accepted).toBe(true);expect(r.state.mouse).toEqual({x:s.mouse.x+dx,y:s.mouse.y+dy});expect(r.state.turn).toBe(1);
    expect(r.state.boundRest).toBe(true);expect(r.state.hidden).toBe(false);expect(engine.boundTargets(r.state)).toEqual([]);
    expect(soundForAction(s,r.state,a)).toBe('footstep');if(dx)expect(r.state.facing).toBe(dx>0?'right':'left');
    expect(engine.act(r.state,a)).toEqual({state:r.state,accepted:false});
    for(const rejected of [{type:'hide'},{type:'climb'},{type:'listen'},{type:'move',dx:3,dy:0}] as Action[])
      expect(engine.act(r.state,rejected)).toEqual({state:r.state,accepted:false});
    const before=structuredClone(r.state);engine.planSnakes(r.state);engine.visibleTiles(r.state);engine.boundTargets(r.state);expect(r.state).toEqual(before);
    const recovered=engine.act(r.state,{type:'wait'}).state;expect(recovered.boundRest).toBe(false);expect(engine.boundTargets(recovered).length).toBeGreaterThan(0);
  });
  it('collects both finite pickups with one crunch; ordinary grass is untouched and gives nothing',()=>{
    const {level,engine,start}=arena();level.tiles[7][4]=level.tiles[7][5]=level.tiles[7][6]='grass';
    level.food=[{id:'a',kind:'shoots',x:4,y:7},{id:'b',kind:'clover',x:5,y:7},{id:'c',kind:'dandelion',x:7,y:7}];
    const terrain=structuredClone(level.tiles),s=start(),action:Action={type:'bound',dx:2,dy:0},r=engine.act(s,action);
    expect(r.state.levelScore).toBe(5);expect(r.state.tally).toMatchObject({shoots:1,clover:1,dandelion:0});expect(r.state.food).toEqual([level.food[2]]);
    expect(soundForAction(s,r.state,action)).toBe('crunch');
    const grass=engine.act(r.state,{type:'move',dx:1,dy:0}).state;expect(grass.levelScore).toBe(5);expect(grass.boundRest).toBe(false);expect(level.tiles).toEqual(terrain);
    const flower=engine.act(grass,{type:'move',dx:1,dy:0}).state;expect(flower.levelScore).toBe(10);expect(flower.tally.dandelion).toBe(1);
  });
  for(const tile of ['rock','tree'] as Tile[])for(const step of [1,2])it('never jumps a '+tile+' at step '+step,()=>{
    const {level,engine,start}=arena();level.tiles[7][3+step]=tile;const s=start();
    expect(engine.boundPath(s,2,0)).toBeNull();expect(engine.act(s,{type:'bound',dx:2,dy:0})).toEqual({state:s,accepted:false});
    if(tile==='tree'&&step===1)expect(engine.act(s,{type:'move',dx:1,dy:0}).accepted).toBe(true);
  });
  it('cannot skip an intermediate exit, but may land on one',()=>{
    const {level,engine,start}=arena();level.tiles[7][4]='exit';level.exits.push({x:4,y:7});let s=start();
    expect(engine.act(s,{type:'bound',dx:2,dy:0}).accepted).toBe(false);
    level.tiles[7][4]='ground';level.tiles[7][5]='exit';level.exits[1]={x:5,y:7};s=start();
    const end=engine.act(s,{type:'bound',dx:2,dy:0}).state;expect(end.status).toBe('won');expect(end.completed).toHaveLength(1);expect(end.turn).toBe(1);
  });
  it('rejects malformed directions, diagonal walking/Squeeze, and other animals’ abilities',()=>{
    const {level,engine,start}=arena();level.tiles[6][3]=level.tiles[7][4]='rock';const s=start();
    for(const [dx,dy]of [[0,0],[1,0],[3,0],[1,1],[2,2],[2.1,0],[NaN,0],[Infinity,0]])expect(engine.act(s,{type:'bound',dx,dy})).toEqual({state:s,accepted:false});
    expect(engine.canMove(s,1,-1)).toBe(false);expect(engine.squeezePeek(s,{x:4,y:6})).toBe(false);
    for(const a of [{type:'hide'},{type:'climb'},{type:'descend'},{type:'listen'},{type:'pounce',dx:0,dy:2},{type:'swoop',dx:0,dy:2}] as Action[])
      expect(engine.act(s,a)).toEqual({state:s,accepted:false});
  });
  for(const species of ['mouse','snake','squirrel','fox','owl'] as const)it(species+' cannot Bound',()=>{
    const {engine,start}=arena(species),s=start();expect(engine.boundTargets(s)).toEqual([]);expect(engine.act(s,{type:'bound',dx:2,dy:0})).toEqual({state:s,accepted:false});
  });
  it('resolves a visible predator on the first cell before collecting or jumping past it',()=>{
    const {level,engine,start}=arena();level.snakes=[{id:'fox',kind:'fox',start:{x:4,y:7},patrol:[{x:4,y:7}]}];
    level.food=[{id:'far',kind:'dandelion',x:5,y:7}];const r=engine.act(start(),{type:'bound',dx:2,dy:0});
    expect(r.accepted).toBe(true);expect(r.state.status).toBe('caught');expect(r.state.mouse).toEqual({x:4,y:7});expect(r.state.levelScore).toBe(0);expect(r.state.food).toEqual(level.food);
    const retry=engine.act(r.state,{type:'retry'}).state;expect(retry.boundRest).toBe(false);expect(retry.retries).toBe(1);expect(retry.food).toEqual(level.food);
  });
  it('preserves prior pickups when a visible predator occupies the landing',()=>{
    const {level,engine,start}=arena();level.snakes=[{id:'fox',kind:'fox',start:{x:5,y:7},patrol:[{x:5,y:7}]}];
    level.tiles[7][4]='grass';level.food=[{id:'a',kind:'shoots',x:4,y:7},{id:'b',kind:'clover',x:5,y:7}];
    const s=engine.act(start(),{type:'bound',dx:2,dy:0}).state;expect(s.status).toBe('caught');expect(s.levelScore).toBe(2);expect(s.food).toEqual([level.food[1]]);
  });
  it('unseen owl cannot capture a Bound landing; next-turn visible owl can, with its original plan intact',()=>{
    const {level,engine,start}=arena();level.tiles[8][4]='tree';level.snakes=[{id:'owl',kind:'owl',start:{x:5,y:8},patrol:[{x:5,y:8}]}];
    const s=start();s.seen=level.tiles.flatMap((row,y)=>row.map((_,x)=>key({x,y}))).sort();
    expect(engine.visibleTiles(s).has('5,8')).toBe(false);expect(engine.planSnakes(s)[0].to).toEqual({x:5,y:7});
    const after=engine.act(s,{type:'bound',dx:2,dy:0}).state;expect(after.status).toBe('playing');expect(after.mouse).toEqual({x:5,y:7});expect(after.snakes[0]).toMatchObject({x:5,y:8});
    expect(engine.visibleTiles(after).has('5,8')).toBe(true);
    const caught=engine.act(after,{type:'wait'}).state;expect(caught.status).toBe('caught');expect(caught.climbed).toBeUndefined();expect(caught.boundRest).toBe(false);
  });
});
describe('current meadow trips, saves and accounting',()=>{
  it('freezes every existing species’ v5 maps and retains v5 save replay',()=>{
    const hashes={mouse:'d57addd9b1794911592d928a3e7f64a90e983565618fe87ee3a66c7f7fadbef5',snake:'df26eaadfa02307547dfa7098dffa24bf43536abe10fd266e0ed9bc97766318f',squirrel:'af9a7532817f80ff3bc633640f09eececde5e0b9ba47d8e9cd1ba75e8a05431c',fox:'fb930da187bdbd00062fb373e696fa679833d9f91d2bbd2372c6642a7c1f240b',owl:'c77dd31724be0fd26dcb600c925cdae568cdb424651cd011057beb382d095ab0'};
    for(const species of Object.keys(hashes)as(keyof typeof hashes)[]){
      const old=generateSqueezeWoodlandTrip(species,1,seeds);expect(createHash('sha256').update(JSON.stringify(old)).digest('hex')).toBe(hashes[species]);
      expect(generateForageTrip(species,1,seeds)).toEqual(old);
      const save=newGame(species,{version:5,difficulty:1,seeds});expect(decodeSave(JSON.stringify(save))).toEqual(save);
    }
  });
  for(const difficulty of [1,4,13,48,98])it('grass-only distributed forage, fixed counts and engine escape through '+difficulty+'/+1/+2',()=>{
    const trip=prepareTrip({species:'rabbit',difficulty,baseSeed:734111,exclude:[]}),maps=generateMeadowTrip('rabbit',difficulty,trip.seeds);
    expect(trip.version).toBe(16);expect(maps.map(m=>m.difficulty)).toEqual([difficulty,difficulty+1,difficulty+2]);
    expect(generateMeadowTrip('rabbit',difficulty,trip.seeds)).toEqual(maps);expect(generatedLevels('rabbit',trip)).toEqual(maps.map(m=>m.level));
    for(const map of maps){const l=map.level,inventory=rabbitInventory(l.width,l.height),reachable=groundDistances(l),sectors=new Set<string>();
      expect(l.food.length).toBe(inventory.shoots+inventory.clover+inventory.dandelion);expect(l.beetles).toEqual([]);expect(l.prey).toBeUndefined();
      expect(l.snakes.length).toBe(map.difficulty===1?0:predatorCount('rabbit',map.difficulty));
      expect(l.snakes.every(p=>PREDATOR_POOLS.rabbit.some(([kind])=>kind===p.kind))).toBe(true);
      expect(new Set(Object.values(l.treeKinds!))).toEqual(new Set(l.treeSpecies));expect(l.treeSpecies).toEqual(maps[0].level.treeSpecies);
      expect(new Set(l.food.map(key)).size).toBe(l.food.length);
      for(const f of l.food){expect(l.tiles[f.y][f.x]).toBe('grass');expect(reachable.has(key(f))).toBe(true);
        sectors.add(Math.min(2,Math.floor((f.x-1)*3/(l.width-2)))+','+Math.min(2,Math.floor((f.y-1)*3/(l.height-2))));}
      expect(sectors.size).toBeGreaterThanOrEqual(7);expect(map.foodValue).toBe(inventory.shoots*3+inventory.clover*4+inventory.dandelion*6);
    }
    const proof=certifyTrip(maps,trip);expect(proof.status).toBe('survived');expect(proof.actions.some(a=>a.type==='bound')).toBe(true);
    let state=newGame('rabbit',trip);expect(maximumScore(state)).toBeCloseTo(directScoreCeiling('rabbit',difficulty),7);
    for(const action of proof.actions){const result=act(state,action);expect(result.accepted).toBe(true);state=result.state;expect(decodeSave(JSON.stringify(state))).toEqual(state);}
    expect(state.status).toBe('won');expect(state.completed).toHaveLength(3);
    expect(totalScore(state)).toBe(Math.round(state.completed.reduce((n,r,i)=>n+r.score*scoreMultiplier(difficulty+i),0)));
  },difficulty===98?60000:15000); // Maximum-map generation + every-action save replay is a correctness check, not a phone latency budget.
  it('cooldown survives reload, invalid flags/version are rejected, and the largest fully explored save fits the existing bound',()=>{
    const trip=prepareTrip({species:'rabbit',difficulty:98,baseSeed:4294967295,exclude:[]});let s=newGame('rabbit',trip);
    const p=boundTargets(s)[0];expect(p).toBeDefined();s=act(s,{type:'bound',dx:p.x-s.mouse.x,dy:p.y-s.mouse.y}).state;
    expect(s.boundRest).toBe(true);expect(decodeSave(JSON.stringify(s))).toEqual(s);
    expect(decodeSave(JSON.stringify({...s,boundRest:undefined}))).toBeNull();expect(decodeSave(JSON.stringify({...s,boundRest:1}))).toBeNull();
    expect(decodeSave(JSON.stringify({...s,hidden:true}))).toBeNull();expect(decodeSave(JSON.stringify({...s,trip:{...trip,version:5}}))).toBeNull();
    expect(decodeSave(JSON.stringify({...newGame('mouse'),boundRest:false}))).toBeNull();
    const level=levelOf(s);s.seen=level.tiles.flatMap((row,y)=>row.map((_,x)=>key({x,y}))).sort();
    expect(JSON.stringify(s).length).toBeLessThan(100000);expect(decodeSave(JSON.stringify(s))).toEqual(s);
    expect(()=>generatedLevels('rabbit',{...trip,version:5})).toThrow('Invalid generated trip');
  },30000);
  it('random accepted actions/retries preserve saves, population and unique occupancy',()=>{
    let s=newGame('rabbit',prepareTrip({species:'rabbit',difficulty:4,baseSeed:9271227,exclude:[]})),seed=17;
    for(let i=0;i<180;i++){
      const actions:Action[]=[{type:'wait'},...[[0,-1],[1,0],[0,1],[-1,0]].filter(([dx,dy])=>{const t=levelOf(s).tiles[s.mouse.y+dy]?.[s.mouse.x+dx];return t&&t!=='rock';}).map(([dx,dy])=>({type:'move' as const,dx,dy})),
        ...boundTargets(s).map(p=>({type:'bound' as const,dx:p.x-s.mouse.x,dy:p.y-s.mouse.y}))];
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const action:Action=s.status==='caught'?{type:'retry'}:s.status==='between'?{type:'continue'}:actions[seed%actions.length];
      if(s.status==='won')break;const r=act(s,action);expect(r.accepted).toBe(true);s=r.state;expect(decodeSave(JSON.stringify(s))).toEqual(s);
      expect(new Set(s.snakes.map(key)).size).toBe(s.snakes.length);expect(s.climbed).toBeUndefined();
    }
  });
  it('any Rabbit completion advances only Rabbit; scores, weighted inventory and retained receipts remain separate',()=>{
    const trip=prepareTrip({species:'rabbit',difficulty:1,baseSeed:9271227,exclude:[]}),maps=generateMeadowTrip('rabbit',1,trip.seeds),proof=certifyTrip(maps,trip);
    let s=newGame('rabbit',trip);
    for(const a of proof.actions){s=act(s,a).state;if(s.status==='between'){expect(s.completed).toHaveLength(s.levelIndex+1);expect(s.boundRest===true||s.boundRest===false).toBe(true);}}
    const store=memory();expect(completionStar(s)).toBe('bronze');recordBest(store,s);expect(loadStar(store,'rabbit',1)).toBe('bronze');expect(unlockedLevel(store,'rabbit')).toBe(2);
    for(const species of ['mouse','snake','squirrel','fox','owl'] as const)expect(unlockedLevel(store,species)).toBe(1);
    const penalized={...s,retries:2};expect(totalScore(penalized)).toBe(Math.round(s.completed.reduce((n,r,i)=>n+r.score*scoreMultiplier(1+i),0)-20));
    // Award arithmetic fixture, not evidence that a human can collect every pickup.
    const full=structuredClone(s);full.completed.forEach((r,i)=>{r.food={...r.food,...rabbitInventory(maps[i].level.width,maps[i].level.height)};r.score=FOOD_KINDS.reduce((n,k)=>n+(r.food[k]??0)*foodPoints(k,maps[i].level),0);});
    full.tally={...full.completed[2].food};full.levelScore=full.completed[2].score;full.food=[];delete full.foodReturns;
    expect(decodeSave(JSON.stringify(full))).toEqual(full);expect(completionStar(full)).toBe('gold');recordBest(store,full);recordBest(store,s);expect(loadStar(store,'rabbit',1)).toBe('gold');
  });
  it('Rabbit history persists across workers without replacing existing species’ history',()=>{
    const store=memory();store.setItem(DIRECT_HISTORY_KEY,JSON.stringify({'mouse:1':[99,100,101],'rabbit:1':[4,5,6]}));
    const requests:DirectRequest[]=[];const worker:DirectWorker={onmessage:null,onerror:null,postMessage:r=>requests.push(r),terminate:()=>{}};
    const trips=new FreshTrips(store,()=>worker);trips.start('rabbit',1);expect(requests[0].exclude).toEqual([4,5,6]);
    worker.onmessage!({data:{type:'ready',seeds:[7,8,9]}}as MessageEvent<DirectReply>);expect(trips.take('rabbit',1)).toEqual([7,8,9]);
    const restored=new FreshTrips(store,()=>worker);restored.start('rabbit',1);expect(requests[1].exclude).toEqual([4,5,6,7,8,9]);restored.stop();
    expect(JSON.parse(store.getItem(DIRECT_HISTORY_KEY)!)['mouse:1']).toEqual([99,100,101]);
  });
  it('retains all three supplied art originals byte-for-byte and leaves old food values unchanged',()=>{
    const hashes={'rabbit.webp':'f60977a583cf9d86276bdb9f0dd3a3e284cf95d009446c861813d596fbd38539','rabbit-foods.webp':'eb8c13cbbdf609d774293974112331ade255245a6364564412705395a2b58453','squirrel-foods.webp':'529978ae5d3b4f27f333c2fe1e2e921203a148b1e5edc84abfcff76029e142ad'};
    for(const[file,hash]of Object.entries(hashes))expect(createHash('sha256').update(readFileSync('public/sprites/'+file)).digest('hex')).toBe(hash);
    expect([VALUES.shoots,VALUES.clover,VALUES.dandelion]).toEqual([2,3,5]);expect([VALUES.mushroom,VALUES.acorn,VALUES.berry]).toEqual([20,10,10]);
  });
});
