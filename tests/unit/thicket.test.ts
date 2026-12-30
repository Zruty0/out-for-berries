import { generatePlaytestTrip } from '../../src/game/playtest-generator';
import { thicketScene } from '../thicket-scenes';
import { expect,it } from 'vitest';
import { act,createEngine,newGame,levelOf,canCurl,curled,key,FOOD_KINDS,visibleTiles } from '../../src/game/engine';
import { decodeSave,recordBest,unlockedLevel,loadBest } from '../../src/game/storage';
import { generateThicketTrip,thicketInventory } from '../../src/game/thicket-generator';
import { generateEncounterTrip } from '../../src/game/encounter-generator';
import { generatedLevels } from '../../src/game/generated';
import { PREDATOR_POOLS,COMPETITOR_POOLS,NPC_DIETS,competitorCount } from '../../src/game/encounter-rules';
import { prepareTrip } from '../../src/game/prepare-trip';
import { certifyTrip } from '../../src/calibration/direct-viability';
import { directScoreCeiling } from '../../src/game/scoring';
import { maximumScore } from '../../src/game/awards';
import { soundForAction } from '../../src/sounds';
import { queueFoodReturn,returnFood } from '../../src/game/food-return';
import type { Action,GameState,Level,PredatorKind,Species } from '../../src/game/types';
const seeds=[734111,734222,734333];
const modes=['hedgehog','badger','moose'] as const;
function fixture(species:Species='hedgehog'){
 const level:Level={id:'wildlife-v8-thicket-test',name:'Thicket',subtitle:'',intro:'',width:15,height:15,start:{x:7,y:7},exits:[{x:1,y:0}],food:[],prey:[],beetles:[],competitors:[],snakes:[],tiles:Array.from({length:15},(_,y)=>Array.from({length:15},(_,x)=>!x||!y||x===14||y===14?'rock':'ground'))};level.tiles[0][1]='exit';
 const engine=createEngine({mouse:[level],snake:[level],hedgehog:[level],badger:[level],moose:[level]});
 const predator=(kind:PredatorKind='fox',x=6,y=7,id='hunter')=>level.snakes.push({id,kind,start:{x,y},patrol:[{x,y},{x:2,y:2}]});
 const start=()=>{const s=engine.newGame(species);for(const p of s.snakes){p.lastSeen={...s.mouse};p.searchTurns=4;}return s;};
 return {level,engine,predator,start};
}
function conserved(s:GameState,l:Level){
 for(const k of FOOD_KINDS){const count=(food:GameState|Level)=>food.food.filter(p=>p.kind===k).length+(k==='beetle'?food.beetles.length:(food.prey??[]).filter(p=>p.kind===k).length);expect(count(s)+(s.foodReturns??[]).filter(p=>p.kind===k).length+(s.tally[k]??0),k).toBe(count(l));}
 const actors=[...s.snakes,...s.prey??[],...s.beetles,...s.competitors??[]];expect(new Set(actors.map(key)).size).toBe(actors.length);
 if(s.status!=='caught')expect(actors.some(p=>key(p)===key(s.mouse))).toBe(false);
}
it('Curl protects six resolutions, exposes its zero endpoint, and recovers only after uncurling',()=>{
 const f=fixture();f.predator();let s=f.start();expect(f.engine.act(s,{type:'wait'}).state.status).toBe('caught');
 const before=s;s=f.engine.act(s,{type:'curl'}).state;expect(s).toMatchObject({turn:1,status:'playing',curlUntil:6,curlCharge:0});expect(soundForAction(before,s,{type:'curl'})).toBeNull();
 for(const a of [{type:'curl'},{type:'move',dx:1,dy:0},{type:'hide'},{type:'climb'},{type:'daze',actor:'predator',id:'hunter'}] as Action[])expect(f.engine.act(s,a)).toEqual({state:s,accepted:false});
 expect(f.engine.planSnakes(s)[0].to).toBeNull();expect(f.engine.planSnakes(structuredClone(s))).toEqual(f.engine.planSnakes(s));
 s=f.engine.act(s,{type:'wait'}).state;expect(s).toMatchObject({turn:2,status:'playing'});expect(curled(s,s.turn)).toBe(true);
 for(let turn=3;turn<=6;turn++){s=f.engine.act(s,{type:'wait'}).state;expect(s).toMatchObject({turn,status:'playing'});expect(curled(s,s.turn)).toBe(turn<6);}expect(curled(s,s.turn)).toBe(false);expect(canCurl(s)).toBe(false);
 expect(f.engine.act(s,{type:'wait'}).state.status).toBe('caught');
 expect(f.engine.act(s,{type:'move',dx:1,dy:0}).accepted).toBe(false);
 // The exposed zero endpoint is not another protected turn or a free recharge.
 expect(f.engine.act(s,{type:'unroll'}).state.status).toBe('caught');
});
for(const species of modes)it(species+' inherits pre-action visibility capture safety, not a persistent grace flag',()=>{
 const f=fixture(species);f.predator(species==='hedgehog'?'fox':'wolf',7,3);let s=f.start();
 expect(f.engine.visibleTiles(s).has('7,3')).toBe(false);s=f.engine.act(s,{type:'move',dx:0,dy:-1}).state;expect(s.status).toBe('playing');expect(f.engine.visibleTiles(s).has(key(s.snakes[0]))).toBe(true);
 expect(f.engine.act(s,{type:'move',dx:0,dy:-1}).state.status).toBe('caught');
});
it('Wolf drops Curl pursuit, patrols through six protected resolutions and reacquires without stale memory',()=>{
 const f=fixture();f.predator('wolf');let s=f.engine.act(f.start(),{type:'curl'}).state;
 expect(s.snakes[0].lastSeen).toBeNull();const cells=new Set([key(s.snakes[0])]);
 for(let i=0;i<5;i++){const plan=f.engine.planSnakes(s)[0];expect(plan.target).not.toEqual(s.mouse);s=f.engine.act(s,{type:'wait'}).state;cells.add(key(s.snakes[0]));expect(s.status).toBe('playing');expect(s.snakes[0].lastSeen).toBeNull();}
 expect(cells.size).toBeGreaterThan(2);expect(curled(s,s.turn)).toBe(false);
 s.snakes[0].x=6;s.snakes[0].y=7;expect(f.engine.planSnakes(s)[0].spotting).toBe(true);
});
it('a curled player does not lend its protection to an exposed competitor quarry',()=>{
 const f=fixture();f.predator('wolf',5,8);f.level.snakes[0].patrol=[{x:5,y:8},{x:2,y:8}];
 f.level.competitors=[{id:'quarry',kind:'hedgehog',x:5,y:5}];
 const s=f.start();s.turn=1;s.curlUntil=6;s.curlReadyTurn=7;
 s.snakes[0].quarry={id:'quarry',actor:'competitor'};s.snakes[0].lastSeen={x:5,y:5};
 const before=structuredClone(s),plan=f.engine.planSnakes(s)[0];
 expect(plan).toMatchObject({target:{x:5,y:5},to:{x:5,y:7},seesMouse:false,quarry:{id:'quarry',actor:'competitor'}});
 expect(f.engine.planSnakes(structuredClone(s))[0]).toEqual(plan);expect(s).toEqual(before);
 const next=f.engine.act(s,{type:'wait'}).state;
 expect(next.status).toBe('playing');expect(next.snakes[0]).toMatchObject({x:5,y:7,lastSeen:{x:5,y:5},quarry:{id:'quarry',actor:'competitor'}});
 expect(curled(next,next.turn)).toBe(true);conserved(next,f.level);
 s.competitors![0].curlUntil=6;s.competitors![0].curlReadyTurn=7;
 expect(f.engine.planSnakes(s)[0].quarry).toBeUndefined();
});
it('manual unroll costs one vulnerable action and cannot bypass Curl recovery',()=>{
 const f=fixture();let s=f.engine.act(f.start(),{type:'curl'}).state;s=f.engine.act(s,{type:'unroll'}).state;
 expect(s.turn).toBe(2);expect(curled(s,s.turn)).toBe(false);expect(canCurl(s)).toBe(false);
 expect(f.engine.act(s,{type:'unroll'}).accepted).toBe(false);
 for(let i=0;i<5;i++)s=f.engine.act(s,{type:'wait'}).state;expect(canCurl(s)).toBe(true);
});
it('Badger unroll is committed, costs its attack, and cannot let a following Fox capture on that same action',()=>{
 const f=fixture();f.predator('badger');f.predator('fox',7,6,'fox');let s=f.engine.act(f.start(),{type:'curl'}).state;
 expect(s.status).toBe('playing');expect(curled(s,s.turn)).toBe(true);
 expect(f.engine.planSnakes(s)[0].unrollTarget).toEqual({id:'player',actor:'player'});
 s=f.engine.act(s,{type:'wait'}).state;expect(s.status).toBe('playing');expect(curled(s,s.turn)).toBe(false);conserved(s,f.level);
 expect(f.engine.act(s,{type:'wait'}).state.status).toBe('caught');
});
it('Daze is zero-turn, cancels all target attacks, requires a normal opportunity; repeated identity within inclusive four turns causes ten-turn fear',()=>{
 const f=fixture('badger');f.predator('wolf');let s=f.start();const action={type:'daze',actor:'predator',id:'hunter'} as const;
 expect(f.engine.dazeTargets(s).map(p=>p.id)).toContain('hunter');s=f.engine.act(s,action).state;
 expect(s.turn).toBe(0);expect(s.dazeReadyTurn).toBe(2);expect(s.snakes[0]).toMatchObject({stunUntil:1,recoverUntil:2,dazeHitTurn:0});
 expect(f.engine.planSnakes(s)[0].to).toBeNull();expect(f.engine.act(s,action)).toEqual({state:s,accepted:false});
 s=f.engine.act(s,{type:'wait'}).state;expect(s.status).toBe('playing');expect(s.snakes[0].stunUntil).toBeUndefined();expect(f.engine.dazeTargets(s)).toEqual([]);
 expect(f.engine.planSnakes(s)[0].to).toEqual(s.mouse);s=f.engine.act(s,{type:'move',dx:1,dy:0}).state;expect(s.turn).toBe(2);
 s=f.engine.act(s,action).state;expect(s.turn).toBe(2);expect(s.snakes[0].fearUntil).toBe(12);
 s=f.engine.act(s,{type:'wait'}).state;expect(f.engine.planSnakes(s)[0].to).toBeNull(); // Wolf's fourth-turn rest remains fixed.
 s=f.engine.act(s,{type:'wait'}).state;const fear=f.engine.planSnakes(s)[0];expect(fear.to).not.toBeNull();expect(Math.abs(fear.to!.x-s.mouse.x)+Math.abs(fear.to!.y-s.mouse.y)).toBeGreaterThan(Math.abs(fear.from.x-s.mouse.x)+Math.abs(fear.from.y-s.mouse.y));
 for(let i=0;i<8;i++)s=f.engine.act(s,{type:'wait'}).state;expect(s.turn).toBe(12);expect(s.snakes[0].fearUntil).toBeUndefined();
});
for(const delta of [4,5])it('Daze repeated-hit boundary '+delta+' turns',()=>{
 const f=fixture('badger');f.level.competitors=[{id:'r',kind:'badger',x:8,y:7}];let s=f.start();s.competitors![0].dazeHitTurn=0;s.turn=delta;
 s=f.engine.act(s,{type:'daze',actor:'competitor',id:'r'}).state;expect(s.competitors![0].fearUntil).toBe(delta===4?14:undefined);expect(s.levelScore).toBe(0);
});
it('Daze range/visibility/invalid role are fail-closed; Daze unroll immediately permits a legal capture',()=>{
 const f=fixture('badger');f.level.prey=[{id:'dinner',kind:'hedgehog',x:8,y:7,curlUntil:3,curlReadyTurn:4}];let s=f.start();
 for(const a of [{type:'daze',actor:'prey',id:'absent'},{type:'daze',actor:'competitor',id:'dinner'}] as Action[])expect(f.engine.act(s,a)).toEqual({state:s,accepted:false});
 const far=structuredClone(s);far.prey![0].x=11;expect(f.engine.dazeTargets(far)).toEqual([]);f.level.tiles[7][8]='tree';far.prey![0].x=9;expect(f.engine.dazeTargets(far)).toEqual([]);f.level.tiles[7][8]='ground';
 s=f.engine.act(s,{type:'daze',actor:'prey',id:'dinner'}).state;expect(s.prey![0].curlUntil).toBeUndefined();expect(s.prey![0].captureAfter).toBeUndefined();
 expect(f.engine.canMove(s,1,0)).toBe(true);expect(s.levelScore).toBe(0);
 s=f.engine.act(s,{type:'move',dx:1,dy:0}).state;expect(s.tally.hedgehog).toBe(1);expect(s.levelScore).toBe(35);expect(s.prey).toEqual([]);
});
it('NPC Hedgehog curls against Badger and Fox; Badger competitor unrolls now and captures only later into conserved return ledger',()=>{
 const f=fixture('badger');f.level.start={x:12,y:12};f.level.prey=[{id:'dinner',kind:'hedgehog',x:6,y:7,curlUntil:3,curlReadyTurn:4}];f.level.competitors=[{id:'b',kind:'badger',x:7,y:7}];let s=f.start();
 expect(f.engine.planCompetitors(s)[0].unrollId).toBe('dinner');s=f.engine.act(s,{type:'wait'}).state;
 expect(s.prey).toHaveLength(1);expect(s.prey![0].curlUntil).toBeUndefined();expect(s.levelScore).toBe(0);
 s=f.engine.act(s,{type:'wait'}).state;expect(s.prey).toHaveLength(0);expect(s.foodReturns?.[0]).toMatchObject({id:'dinner',kind:'hedgehog',readyTurn:5});conserved(s,f.level);
 const p=fixture('badger');p.level.prey=[{id:'h',kind:'hedgehog',x:8,y:7}];expect(p.engine.planPrey(p.start())[0].curl).toBe(true);expect(p.engine.act(p.start(),{type:'wait'}).state.prey![0].curlUntil).toBe(6);
});
for(const blocked of [false,true])for(const role of ['competitor','predator']as const)it('Charge '+role+' push '+(blocked?'blocked':'free')+' stuns once without reward, permits recovery and preserves occupancy',()=>{
 const f=fixture('moose');if(role==='competitor')f.level.competitors=[{id:'target',kind:'deer',x:9,y:7,vaultRest:0}];else f.predator('wolf',9,7,'target');if(blocked)f.level.tiles[7][10]='rock';
 let s=f.start();const a={type:'charge',actor:role,id:'target'} as const;expect(f.engine.chargeTargets(s).map(p=>p.id)).toContain('target');
 const before=s;s=f.engine.act(s,a).state;expect(s.turn).toBe(1);expect(s.mouse).toEqual({x:blocked?8:9,y:7});const target=role==='competitor'?s.competitors![0]:s.snakes[0];expect(target).toMatchObject({x:blocked?9:10,y:7,stunUntil:2,recoverUntil:3});expect(s.levelScore).toBe(0);conserved(s,f.level);expect(soundForAction(before,s,a)).not.toBe('crunch');
 expect(f.engine.act(s,a)).toEqual({state:s,accepted:false});expect(f.engine.chargeTargets(s)).toEqual([]);
 const pausedPlan=role==='competitor'?f.engine.planCompetitors(s)[0]:f.engine.planSnakes(s)[0];expect(pausedPlan.to).toBeNull();
 s=f.engine.act(s,{type:'move',dx:0,dy:1}).state;expect(s.turn).toBe(2);expect(s.status).toBe('playing');conserved(s,f.level);
 const held=role==='competitor'?s.competitors![0]:s.snakes[0];expect(held).toMatchObject({x:target.x,y:target.y,recoverUntil:3});expect(held.stunUntil).toBeUndefined();
 expect(f.engine.chargeTargets(s).some(p=>p.id==='target')).toBe(false);
 const normalPlan=role==='competitor'?f.engine.planCompetitors(s)[0]:f.engine.planSnakes(s)[0];expect(normalPlan.to).not.toBeNull();
 s=f.engine.act(s,{type:'move',dx:0,dy:1}).state;expect((role==='competitor'?s.competitors![0]:s.snakes[0]).recoverUntil).toBeUndefined();
});
it('Charge suppresses rival feeding and pending Curl activation during impact AND the next action',()=>{
 const f=fixture('moose');f.level.competitors=[{id:'r',kind:'bear',x:9,y:7}];f.level.food=[{id:'meal',kind:'berry',x:10,y:7}];
 let s=f.engine.act(f.start(),{type:'charge',actor:'competitor',id:'r'}).state;
 expect(s.food).toHaveLength(1);expect(s.foodReturns??[]).toEqual([]);s=f.engine.act(s,{type:'wait'}).state;
 expect(s.food).toHaveLength(1);expect(s.foodReturns??[]).toEqual([]);expect(s.competitors![0]).toMatchObject({x:10,y:7});
 const curl=fixture('moose');curl.level.competitors=[{id:'h',kind:'hedgehog',x:9,y:7}];curl.predator('wolf',9,9);
 const start=curl.start();expect(curl.engine.planCompetitors(start)[0]).toMatchObject({curl:true});
 let n=curl.engine.act(start,{type:'charge',actor:'competitor',id:'h'}).state;expect(n.competitors![0].curlUntil).toBeUndefined();
 n=curl.engine.act(n,{type:'wait'}).state;expect(n.competitors![0].curlUntil).toBeUndefined();expect(n.competitors![0].stunUntil).toBeUndefined();
});
it('Charge rejects diagonal, long, hidden, climbed, rock/refuge and occupied approaches; blocked animal behind is never chain-pushed',()=>{
 const f=fixture('moose');f.level.competitors=[{id:'r',kind:'deer',x:8,y:8,vaultRest:0}];let s=f.start();expect(f.engine.chargeTargets(s)).toEqual([]);
 s.competitors![0]={id:'r',kind:'squirrel',x:8,y:7,climbed:true};f.level.tiles[7][8]='tree';expect(f.engine.chargeTargets(s)).toEqual([]);
 s.competitors![0]={id:'r',kind:'bobcat',x:8,y:7};f.level.tiles[7][8]='rock';expect(f.engine.chargeTargets(s)).toEqual([]);f.level.tiles[7][8]='ground';
 s.competitors![0]={id:'r',kind:'deer',x:10,y:7,vaultRest:0};expect(f.engine.chargeTargets(s)).toEqual([]);
 s.competitors![0].x=9;s.beetles=[{id:'obstacle',x:8,y:7}];expect(f.engine.chargeTargets(s).some(p=>p.id==='r')).toBe(false);s.beetles=[];
 s.competitors!.push({id:'behind',kind:'moose',x:10,y:7});s=f.engine.act(s,{type:'charge',actor:'competitor',id:'r'}).state;expect(s.mouse).toEqual({x:8,y:7});expect(s.competitors![0].x).toBe(9);conserved(s,{...f.level,competitors:s.competitors});
});
it('Charge collects only ordinary plant food on its clear approach, never the struck animal',()=>{
 const f=fixture('moose');f.level.food=[{id:'shoot',kind:'shoots',x:8,y:7},{id:'twig',kind:'twigs',x:9,y:7}];f.level.foodValues={shoots:3};f.level.competitors=[{id:'r',kind:'moose',x:9,y:7}];
 const s=f.start(),a={type:'charge',actor:'competitor',id:'r'}as const,n=f.engine.act(s,a).state;expect(n.levelScore).toBe(7);expect(n.competitors).toHaveLength(1);expect(n.tally).toMatchObject({shoots:1,twigs:1});expect(soundForAction(s,n,a)).toBe('crunch');conserved(n,f.level);
});
it('Moose Tall keeps radius3 and sees through rocks but not trees; no Climb/Hide or animal pickups',()=>{
 const f=fixture('moose');f.level.tiles[7][8]='rock';f.level.tiles[6][7]='tree';const s=f.start(),seen=f.engine.visibleTiles(s);
 expect(seen.has('9,7')).toBe(true);expect(seen.has('7,5')).toBe(false);expect(seen.has('11,7')).toBe(false);
 expect(f.engine.act(s,{type:'climb'}).accepted).toBe(false);expect(f.engine.act(s,{type:'hide'}).accepted).toBe(false);
});
for(const species of modes)it(species+' real ability scenes round-trip pending effects, reject corrupt timers and clear on retry',()=>{
 const scene=thicketScene(species),s=scene.state;
 const action:Action=species==='hedgehog'?{type:'curl'}:{type:species==='badger'?'daze':'charge',...scene.target};
 let n=act(s,action).state;expect(decodeSave(JSON.stringify(n))).toEqual(n);
 if(species==='badger'){
  const old=structuredClone(n);old.prey!.find(p=>p.id===old.dazed!.id)!.captureAfter=old.turn+1;
  expect(decodeSave(JSON.stringify(old))).toEqual(n);
  old.prey!.find(p=>p.id===old.dazed!.id)!.captureAfter=old.turn+2;expect(decodeSave(JSON.stringify(old))).toBeNull();
  const broken=structuredClone(n);delete broken.dazed;expect(decodeSave(JSON.stringify(broken))).toBeNull();
  const far=structuredClone(n);far.dazed!.before.recoverUntil=n.turn+50;expect(decodeSave(JSON.stringify(far))).toBeNull();
  const future=structuredClone(n);future.dazed!.before.dazeHitTurn=n.turn+1;future.prey!.find(p=>p.id===future.dazed!.id)!.fearUntil=n.turn+10;expect(decodeSave(JSON.stringify(future))).toBeNull();
  const feared=structuredClone(s);const prey=feared.prey!.find(p=>p.id===scene.target.id)!;prey.dazeHitTurn=0;
  const twice=act(feared,action).state;expect(twice.prey!.find(p=>p.id===prey.id)!.fearUntil).toBe(s.turn+10);expect(decodeSave(JSON.stringify(twice))).toEqual(twice);
 }
 const bad=structuredClone(n);bad.curlUntil=n.turn+99;expect(decodeSave(JSON.stringify(bad))).toBeNull();
 for(let i=0;i<2&&n.status==='playing';i++){n=act(n,{type:'wait'}).state;expect(decodeSave(JSON.stringify(n))).toEqual(n);}
 const retry=act({...n,status:'caught'},{type:'retry'}).state;expect(retry).toEqual({...newGame(species,s.trip),retries:1});
});
for(const blocked of [true,false])for(const role of ['predator','competitor']as const)it('real Moose '+role+' push scene '+blocked+' saves occupancy and recovery',()=>{
 const scene=thicketScene('moose',role,blocked),n=act(scene.state,{type:'charge',...scene.target}).state;
 expect(decodeSave(JSON.stringify(n))).toEqual(n);conserved(n,levelOf(n));expect(n.levelScore).toBe(scene.state.levelScore);
});
it('a frightened Badger competitor retreats instead of unrolling adjacent food; its retreat is not conditional on that food staying alive',()=>{
 const f=fixture('badger');f.level.prey=[{id:'h',kind:'hedgehog',x:9,y:7,curlUntil:3,curlReadyTurn:4}];f.level.competitors=[{id:'b',kind:'badger',x:8,y:7,fearUntil:10}];const s=f.start(),plan=f.engine.planCompetitors(s)[0];
 expect(plan.unrollId).toBeUndefined();expect(plan.foodTarget).toBeUndefined();expect(plan.to).not.toBeNull();const n=f.engine.act(s,{type:'wait'}).state;expect(n.prey![0].curlUntil).toBe(3);expect(n.competitors![0].y).not.toBe(7);
});
it('Badger Daze targets competitors without food and respects the Raccoon fourth-turn rest during fear',()=>{
 const f=fixture('badger');f.level.competitors=[{id:'r',kind:'raccoon',x:8,y:7}];let s=f.start();s.turn=2;s.competitors![0].dazeHitTurn=0;
 s=f.engine.act(s,{type:'daze',actor:'competitor',id:'r'}).state;expect(s.competitors![0].fearUntil).toBe(12);s=f.engine.act(s,{type:'wait'}).state;
 expect(s.competitors![0]).toMatchObject({x:8,y:7});expect(f.engine.planCompetitors(s)[0].to).toBeNull();expect(s.levelScore).toBe(0);expect(s.competitors).toHaveLength(1);
});
it('Daze preserves unrelated committed predator/prey/competitor plans and the journal reproduces them after reload',()=>{
 const {state,target}=thicketScene('badger');const e=createEngine(),pred=e.planSnakes(state),prey=e.planPrey(state),rivals=e.planCompetitors(state);
 const n=act(state,{type:'daze',...target}).state,loaded=decodeSave(JSON.stringify(n))!;
 expect(e.planSnakes(n)).toEqual(pred);expect(e.planCompetitors(n)).toEqual(rivals);expect(e.planPrey(n).filter(p=>p.id!==target.id)).toEqual(prey.filter(p=>p.id!==target.id));
 expect(e.planPrey(loaded)).toEqual(e.planPrey(n));expect(e.planSnakes(loaded)).toEqual(e.planSnakes(n));
});
for(const species of modes)for(const difficulty of [1,8,13])it(species+' v12 generated diet, peaceful d1, weighted counts, independent save and conserved random turns at '+difficulty,()=>{
 const maps=generateThicketTrip(species,difficulty,seeds);expect(generateThicketTrip(species,difficulty,seeds)).toEqual(maps);
 for(const map of maps){const l=map.level;expect(l.competitors).toHaveLength(competitorCount(map.difficulty));expect(l.snakes.length===0).toBe(map.difficulty===1);expect(l.snakes.every(p=>PREDATOR_POOLS[species].some(([k])=>k===p.kind))).toBe(true);
 const counts=Object.fromEntries(FOOD_KINDS.map(k=>[k,l.food.filter(p=>p.kind===k).length+(k==='beetle'?l.beetles.length:(l.prey??[]).filter(p=>p.kind===k).length)]));
 for(const k of FOOD_KINDS)expect(counts[k],k).toBe(thicketInventory(species,l.width,l.height)[k]??0);
 expect([...l.food,...l.prey??[]].every(p=>NPC_DIETS[species].includes(p.kind))).toBe(true);
 for(const c of l.competitors!)expect(COMPETITOR_POOLS[species].some(([k])=>k===c.kind)).toBe(true);
 }
 let s=newGame(species,{version:12,difficulty,seeds});expect(decodeSave(JSON.stringify(s))).toEqual(s);expect(maximumScore(s)).toBeCloseTo(directScoreCeiling(species,difficulty),7);
 for(let i=0;i<35&&s.status==='playing';i++){
  const a:Action=species==='hedgehog'&&canCurl(s)&&i%5===0?{type:'curl'}:{type:'wait'};s=act(s,a).state;conserved(s,maps[0].level);expect(decodeSave(JSON.stringify(s)),species+' turn '+s.turn).toEqual(s);
 }
 const retry=act({...s,status:'caught'},{type:'retry'}).state;expect(retry).toEqual({...newGame(species,s.trip),retries:1});
 expect(()=>generatedLevels(species,{version:11,difficulty,seeds})).toThrow();
});
for(const species of ['mouse','snake','squirrel','fox','owl','rabbit','raccoon','deer','bobcat']as const)it(species+' retains exact v11 maps in v12 without rebalance',()=>{
 for(const d of [1,8])expect(generateThicketTrip(species,d,seeds)).toEqual(generateEncounterTrip(species,d,seeds));
 const old=newGame(species,{version:11,difficulty:8,seeds});expect(decodeSave(JSON.stringify(old))).toEqual(old);
});
for(const species of modes)for(const difficulty of [1,13,98])it(species+' native preparation, complete consecutive maps through '+(difficulty+2)+', receipts/independent progression and return ledgers',()=>{
 const trip=prepareTrip({species,difficulty,baseSeed:734111,exclude:[]}),maps=generatePlaytestTrip(species,difficulty,trip.seeds),proof=certifyTrip(maps,trip);expect(proof.status).toBe('survived');
 let s=newGame(species,trip);for(const a of proof.actions){s=act(s,a).state;expect(decodeSave(JSON.stringify(s))).toEqual(s);}expect(s.status).toBe('won');expect(s.completed).toHaveLength(3);
 const memory=new Map<string,string>(),store={getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>{memory.set(k,v);},removeItem:(k:string)=>{memory.delete(k);}};
 recordBest(store,s);expect(unlockedLevel(store,species)).toBe(Math.min(98,difficulty+1));for(const other of modes.filter(k=>k!==species))expect(unlockedLevel(store,other)).toBe(1);expect(loadBest(store,species,difficulty,12)).toBeGreaterThanOrEqual(0);
 let food=newGame(species,trip);const l=levelOf(food),item=food.food[0]??food.beetles[0];expect(queueFoodReturn(food,item.id)).toBe(true);food.turn=3;food.mouse=l.start;returnFood(food,l,visibleTiles(food));conserved(food,l);expect(decodeSave(JSON.stringify(food))).toEqual(food);
},60000);
