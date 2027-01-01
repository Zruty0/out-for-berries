import {expect,it} from 'vitest';
import {act,newGame,levelOf,levelsFor,planPrey,totalScore,visibleTiles,flightChoices} from '../../src/game/engine';
import {decodeSave} from '../../src/game/storage';
import {falconEnergyCapacity,terrainFlightTurns,falconEnergyRemaining,usesFalconEnergy,lowFalconEnergy} from '../../src/game/falcon-energy';
import {generateBearTrip} from '../../src/game/bear-generator';
import {certifyFalcon} from '../../src/game/falcon-certificate';
import {prepareTrip} from '../../src/game/prepare-trip';
import {ANIMAL_ROWS,emptyProfile,recordVictory} from '../../src/game/unlocks';
import {completionStar} from '../../src/game/awards';
import {endedGame} from '../../src/game/game-session';
import {previewRequest,pinPreview,failFalconPreview,PREVIEW_KEY} from '../../src/game/game-preview';
import {falconAir} from '../../src/game/player-falcon';
import {key} from '../../src/game/geometry';
import {FreshTrips} from '../../src/fresh-trips';
import type {DirectWorker} from '../../src/fresh-trips';
import {playerFalconScene} from '../player-falcon-scenes';
import type {GameState} from '../../src/game/types';
const seeds=[835111,835222,835333],trip={version:19 as const,difficulty:1,seeds};
const memory=()=>{const data=new Map<string,string>();return {data,removeItem:(k:string)=>{data.delete(k);},getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};};
function scene(mode:'arc'|'double'|'bend'='arc'){const result=playerFalconScene(mode);result.state.trip!.version=19;return result;}
function setTurn(s:GameState,turn:number){const delta=turn-s.turn;for(const p of [...s.prey??[],...s.competitors??[],...s.snakes]){if(p.ambush){p.ambush.start+=delta;p.ambush.end+=delta;}if(p.ambushReadyTurn!==undefined)p.ambushReadyTurn+=delta;}s.turn=turn;}
it('freezes size-based v19 capacity, counting flyable rocks and trees, independently of food/score',()=>{
 const s=newGame('falcon',trip),l=levelOf(s);expect(usesFalconEnergy(s)).toBe(true);expect(falconEnergyCapacity(l)).toBe(76);expect(terrainFlightTurns(l)).toBe(10);
 const copy=structuredClone(l);copy.prey=[];copy.food=[];copy.competitors=[];for(let y=1;y<copy.height-1;y++)for(let x=1;x<copy.width-1;x++)copy.tiles[y][x]='rock';
 expect(falconEnergyCapacity(copy)).toBe(falconEnergyCapacity(l));expect(falconEnergyCapacity(l)).toBeGreaterThanOrEqual(terrainFlightTurns(l)+20);
});
for(const mode of ['arc','double','bend'] as const)it(mode+' flight/capture spends exactly one energy without food refills',()=>{
 const {state,choice}=scene(mode),l=levelOf(state),before=falconEnergyRemaining(state,l),next=act(state,{type:'fly',dx:choice.dx,dy:choice.dy});
 expect(next.accepted).toBe(true);expect(next.state.levelScore).toBeGreaterThan(state.levelScore);expect(falconEnergyRemaining(next.state,l)).toBe(before-1);expect(next.state.hunger).toBeUndefined();expect(decodeSave(JSON.stringify(next.state))).toEqual(next.state);
});
it('Stop and stationary Wait spend one; invalid moves and moving Wait spend none',()=>{
 const {state}=scene();for(const action of [{type:'fly',dx:99,dy:0},{type:'hide'},{type:'wait'}] as const){const next=act(state,action);expect(next.accepted).toBe(false);expect(next.state).toBe(state);}
 const stopped=act(state,{type:'stop'}).state;expect(stopped.turn).toBe(state.turn+1);expect(act(stopped,{type:'stop'}).accepted).toBe(false);
 const waited=act(stopped,{type:'wait'}).state;expect(waited.turn).toBe(stopped.turn+1);expect(falconEnergyRemaining(waited,levelOf(waited))).toBe(falconEnergyRemaining(state,levelOf(state))-2);
});
it('last-unit capture exhausts after food, before NPC movement; retry resets failed food and heading',()=>{
 const {state,choice}=scene(),l=levelOf(state);setTurn(state,falconEnergyCapacity(l)-1);expect(decodeSave(JSON.stringify(state))).toEqual(state);expect(lowFalconEnergy(state,l)).toBe(true);expect(planPrey(state).some(p=>p.to)).toBe(true);
 const next=act(state,{type:'fly',dx:choice.dx,dy:choice.dy}).state;expect(next.status).toBe('caught');expect(next.deathCause).toBe('exhaustion');expect(next.levelScore).toBeGreaterThan(0);expect(next.message).toBe('Out of energy. Try a shorter route.');
 for(const prey of next.prey!)expect({x:prey.x,y:prey.y}).toEqual({x:state.prey!.find(p=>p.id===prey.id)!.x,y:state.prey!.find(p=>p.id===prey.id)!.y});
 expect(next.competitors).toEqual(state.competitors);expect(decodeSave(JSON.stringify(next))).toEqual(next);expect(act(next,{type:'wait'}).accepted).toBe(false);expect(endedGame(next)).toBe(false);
 const profile=emptyProfile();expect(recordVictory(profile,next)).toEqual(profile);
 const retry=act(next,{type:'retry'}).state;expect(retry.turn).toBe(0);expect(retry.levelScore).toBe(0);expect(retry.retries).toBe(1);expect(retry.flight).toEqual({heading:null,steps:0});expect(retry.completed).toEqual(state.completed);expect(retry.prey).toEqual(newGame('falcon',trip).prey);expect(decodeSave(JSON.stringify(retry))).toEqual(retry);
});
it('three actual-engine map exits may use the final unit; continuation refills, receipts stay bounded and awards unchanged',()=>{
 const maps=generateBearTrip('falcon',1,seeds),proof=certifyFalcon(maps,trip);expect(proof.status).toBe('survived');let s=newGame('falcon',trip),exits=0;
 for(const action of proof.actions){
  if(action.type==='continue'){s=act(s,action).state;expect(s.turn).toBe(0);continue;}
  const proposed=act(s,action).state;
  if(proposed.status==='between'||proposed.status==='won'){
   setTurn(s,falconEnergyCapacity(levelOf(s))-1);expect(decodeSave(JSON.stringify(s))).toEqual(s);s=act(s,action).state;exits++;expect(s.deathCause).toBeUndefined();expect(falconEnergyRemaining(s,levelOf(s))).toBe(0);expect(decodeSave(JSON.stringify(s))).toEqual(s);
  }else s=proposed;
 }
 expect(exits).toBe(3);expect(s.status).toBe('won');expect(endedGame(s)).toBe(true);
 const legacy=structuredClone(s);legacy.trip!.version=18;expect(completionStar(s)).toBe(completionStar(legacy));expect(totalScore(s)).toBe(totalScore(legacy));
 const forged=structuredClone(s);forged.completed[0].turns++;expect(decodeSave(JSON.stringify(forged))).toBeNull();
});
it('an accepted concealed-Snake blocked flight still spends the final unit without NPC resolution',()=>{
 const s=newGame('falcon',trip),l=levelOf(s),snake=s.prey!.find(p=>p.kind==='snake')!;setTurn(s,falconEnergyCapacity(l)-1);
 for(let y=2;y<l.height-2;y++)for(let x=2;x<l.width-2;x++){
  const to={x,y},from={x:x-1,y};if(l.tiles[y][x]!=='grass'||!falconAir(l,from)||s.prey!.some(p=>p.id!==snake.id&&(key(p)===key(to)||key(p)===key(from))))continue;
  s.mouse=from;Object.assign(snake,to,{ambush:{start:s.turn-1,end:s.turn+4,discovered:true}});s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();
  expect(decodeSave(JSON.stringify(s))).toEqual(s);expect(flightChoices(s).some(p=>p.dx===1&&p.dy===0)).toBe(true);
  const next=act(s,{type:'fly',dx:1,dy:0});expect(next.accepted).toBe(true);expect(next.state.mouse).toEqual(s.mouse);expect(next.state.flight).toEqual(s.flight);expect(next.state.status).toBe('caught');expect(next.state.deathCause).toBe('exhaustion');expect(next.state.prey!.map(p=>[p.id,p.x,p.y])).toEqual(s.prey!.map(p=>[p.id,p.x,p.y]));expect(decodeSave(JSON.stringify(next.state))).toEqual(next.state);return;
 }throw Error('No blocked-flight scene');
});
it('retry on map two retains earlier receipts and the normal death penalty',()=>{
 const proof=certifyFalcon(generateBearTrip('falcon',1,seeds),trip);let s=newGame('falcon',trip);
 for(const action of proof.actions){s=act(s,action).state;if(action.type==='continue')break;}
 expect(s.levelIndex).toBe(1);const receipts=structuredClone(s.completed),before=totalScore(s);setTurn(s,falconEnergyCapacity(levelOf(s))-1);
 const exhausted=act(s,{type:'wait'}).state;expect(exhausted.deathCause).toBe('exhaustion');expect(decodeSave(JSON.stringify(exhausted))).toEqual(exhausted);
 const retry=act(exhausted,{type:'retry'}).state;expect(retry.completed).toEqual(receipts);expect(retry.levelIndex).toBe(1);expect(retry.turn).toBe(0);expect(totalScore(retry)).toBe(before-10);expect(decodeSave(JSON.stringify(retry))).toEqual(retry);
});
it('rejects live zero/over-budget energy, false exhaustion, hidden ledgers and wrong species',()=>{
 const s=newGame('falcon',trip),cap=falconEnergyCapacity(levelOf(s));
 for(const turns of [cap,cap+1]){const bad=structuredClone(s);setTurn(bad,turns);expect(decodeSave(JSON.stringify(bad))).toBeNull();expect(act(bad,{type:'wait'}).accepted).toBe(false);}
 for(const turns of [0,cap-1,cap+1]){const bad=structuredClone(s);setTurn(bad,turns);bad.status='caught';bad.deathCause='exhaustion';expect(decodeSave(JSON.stringify(bad))).toBeNull();}
 expect(decodeSave(JSON.stringify({...s,energy:{remaining:999}}))).toBeNull();expect(decodeSave(JSON.stringify({...s,hunger:{entry:75,reserve:75,expense:0,overflow:0}}))).toBeNull();
 for(const species of ['wolf','bear','mouse'] as const){const bad=newGame(species,trip);bad.status='caught';bad.deathCause='exhaustion';expect(decodeSave(JSON.stringify(bad))).toBeNull();}
});
for(const version of [17,18] as const)it('legacy Falcon v'+version+' stays energy-free after long play',()=>{
 const s=newGame('falcon',{...trip,version});s.turn=1000;expect(usesFalconEnergy(s)).toBe(false);expect(decodeSave(JSON.stringify(s))).toEqual(s);const next=act(s,{type:'wait'}).state;expect(next.status).toBe('playing');expect(decodeSave(JSON.stringify(next))).toEqual(next);
 const bad={...s,status:'caught',deathCause:'exhaustion'};expect(decodeSave(JSON.stringify(bad))).toBeNull();
});
for(const species of ANIMAL_ROWS.flat().filter(s=>s!=='falcon'))it(species+' retains exact v18 maps and Wait behavior',()=>{
 const old=newGame(species,{...trip,version:18}),current=newGame(species,trip);expect(levelsFor(species,trip)).toEqual(levelsFor(species,old.trip));
 const next=act(current,{type:'wait'}).state;next.trip!.version=18;expect(next).toEqual(act(old,{type:'wait'}).state);
});
for(const difficulty of [1,2,5,10,25,50,98])it('v19 certificate fits all three budgets at '+difficulty,()=>{
 for(const seeds of [[835111,835222,835333],[921431,921542,921653]]){
  const t={...trip,difficulty,seeds},proof=certifyFalcon(generateBearTrip('falcon',difficulty,seeds),t);expect(proof.status).toBe('survived');expect(decodeSave(JSON.stringify(proof.state))).toEqual(proof.state);expect(proof.state.completed.every((r,i)=>r.turns<=falconEnergyCapacity(levelsFor('falcon',t)[i]))).toBe(true);
 }
},30000);
it('old pinned Falcon seeds revalidate exactly; other previews do not acquire a profile',()=>{
 const store=memory();store.setItem(PREVIEW_KEY,JSON.stringify({version:1,epoch:0,items:{'falcon:1':{attempt:0,seeds}}}));
 const request=previewRequest(store,'falcon',1,0,true);expect(request.seeds).toEqual(seeds);expect(request.attempt).toBe(0);expect(request.profile).toBeUndefined();
 const prepared=prepareTrip({species:'falcon',difficulty:1,baseSeed:0,exclude:[],pinnedSeeds:seeds});expect(prepared.version).toBe(19);expect(prepared.seeds).toEqual(seeds);
 expect(()=>pinPreview(store,'falcon',1,0,0,seeds)).toThrow('Invalid game preview');expect(pinPreview(store,'falcon',1,0,0,seeds,19)).toEqual(seeds);expect(previewRequest(store,'falcon',1,0).profile).toBe(19);
 pinPreview(store,'mouse',1,0,0,seeds);expect(previewRequest(store,'mouse',1,0).profile).toBeUndefined();
});
it('failed legacy pin cannot silently reroll; explicit retry advances under lock and stale certification cannot resurrect it',()=>{
 const store=memory();store.setItem(PREVIEW_KEY,JSON.stringify({version:1,epoch:0,items:{'falcon:1':{attempt:0,seeds}}}));
 expect(()=>pinPreview(store,'falcon',1,0,0,[4,5,6],19)).toThrow('changed');failFalconPreview(store,1,0,0,seeds);expect(previewRequest(store,'falcon',1,0).seeds).toEqual(seeds);
 const retry=previewRequest(store,'falcon',1,0,true);expect(retry.attempt).toBe(1);expect(retry.seeds).toBeUndefined();expect(()=>pinPreview(store,'falcon',1,0,0,seeds,19)).toThrow('changed');
 pinPreview(store,'falcon',1,0,1,[4,5,6],19);expect(previewRequest(store,'falcon',1,0,true).attempt).toBe(1);
});
it('worker readiness requires current energy certification and unchanged pinned seeds',()=>{
 let request:unknown;const worker:DirectWorker={onmessage:null,onerror:null,postMessage:r=>{request=r;},terminate:()=>{}};
 const fresh=new FreshTrips(memory(),()=>worker);fresh.start('falcon',1,0,seeds);expect(request).toMatchObject({pinnedSeeds:seeds});
 worker.onmessage!({data:{type:'ready',seeds,profile:18}} as MessageEvent);expect(fresh.peek('falcon',1)).toBeNull();expect(fresh.error).toContain('verified');
 fresh.start('falcon',1,0,seeds);worker.onmessage!({data:{type:'ready',seeds:[4,5,6],profile:19}} as MessageEvent);expect(fresh.peek('falcon',1)).toBeNull();
 fresh.start('falcon',1,0,seeds);worker.onmessage!({data:{type:'ready',seeds,profile:19}} as MessageEvent);expect(fresh.peek('falcon',1)).toEqual(seeds);
});
it('a competing successful revalidation wins over a late failure and malformed readiness is rejected',()=>{
 const store=memory();store.setItem(PREVIEW_KEY,JSON.stringify({version:1,epoch:0,items:{'falcon:1':{attempt:0,seeds}}}));pinPreview(store,'falcon',1,0,0,seeds,19);failFalconPreview(store,1,0,0,seeds);expect(previewRequest(store,'falcon',1,0,true).seeds).toEqual(seeds);
 store.setItem(PREVIEW_KEY,JSON.stringify({version:1,epoch:0,items:{'falcon:1':{attempt:0,seeds,profile:99}}}));expect(()=>previewRequest(store,'falcon',1,0)).toThrow('could not be read');
});
