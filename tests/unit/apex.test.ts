import routes from '../../calibration/apex/representative-routes.json';
import { apexEnding } from '../apex-scenes';
import { expect,it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { act,createEngine,newGame,levelOf,visibleTiles,key,FOOD_KINDS } from '../../src/game/engine';
import { decodeSave,recordBest,unlockedLevel,loadStar,loadBest } from '../../src/game/storage';
import { generatePlaytestTrip } from '../../src/game/playtest-generator';
import { generateApexTrip,apexInventory } from '../../src/game/apex-generator';
import { generateThicketTrip } from '../../src/game/thicket-generator';
import { generatedLevels } from '../../src/game/generated';
import { certifyApex } from '../../src/game/apex-certificate';
import { prepareTrip } from '../../src/game/prepare-trip';
import { HUNGER_INITIAL,HUNGER_SATED,hungerLabel,freshHunger,refill,validHunger } from '../../src/game/hunger';
import { settlement,directScoreCeiling } from '../../src/game/scoring';
import { maximumScore,completionStar } from '../../src/game/awards';
import { NPC_DIETS } from '../../src/game/encounter-rules';
import { queueFoodReturn,returnFood } from '../../src/game/food-return';
import { soundForAction } from '../../src/sounds';
import type { GameState,Level,Action,GeneratedTrip,Species } from '../../src/game/types';
const seeds=[835111,835222,835333];
function fixture(species:'wolf'|'bear'='wolf'){
 const level:Level={id:'wildlife-v8-apex-test',name:'Apex',subtitle:'',intro:'',width:11,height:11,start:{x:5,y:5},exits:[{x:5,y:0}],food:[],prey:[],beetles:[],competitors:[],snakes:[],tiles:Array.from({length:11},(_,y)=>Array.from({length:11},(_,x)=>!x||!y||x===10||y===10?'rock':'ground'))};level.tiles[0][5]='exit';
 const engine=createEngine({mouse:[level],snake:[level],wolf:[level],bear:[level],deer:[level]});return {level,engine,start:()=>engine.newGame(species)};
}
function reserve(s:GameState,n:number){s.turn=HUNGER_INITIAL-n;s.hunger={entry:HUNGER_INITIAL,reserve:n,expense:s.turn,overflow:0};return s;}
function conserved(s:GameState,l:Level){for(const k of FOOD_KINDS){const count=(p:GameState|Level)=>p.food.filter(f=>f.kind===k).length+(k==='beetle'?p.beetles.length:(p.prey??[]).filter(f=>f.kind===k).length);expect(count(s)+(s.foodReturns??[]).filter(f=>f.kind===k).length+(s.tally[k]??0),k).toBe(count(l));}}
for(const species of ['wolf','bear']as const){
 it(species+' hunger changes only on accepted world turns; no real-time, invalid-input, preview or reload drain',()=>{
  const s=newGame(species,{version:13,difficulty:1,seeds});expect(s.hunger).toEqual(freshHunger());expect(s.levelScore).toBe(0);expect(decodeSave(JSON.stringify(s))).toEqual(s);
  for(const a of [{type:'hide'},{type:'climb'},{type:'listen'},{type:'move',dx:10,dy:0},{type:'daze',actor:'prey',id:s.prey![0].id}]as Action[])expect(act(s,a)).toEqual({state:s,accepted:false});
  const f=fixture(species);for(let n=0;n<5;n++){f.engine.planPrey(f.start());f.engine.grabTargets(f.start());}expect(s.hunger!.reserve).toBe(HUNGER_INITIAL);
  const next=act(s,{type:'wait'}).state;expect(next.hunger).toEqual({entry:360,reserve:359,expense:1,overflow:0});expect(decodeSave(JSON.stringify(next))).toEqual(next);
 });
 for(const pickup of [false,true])it(species+' pickup-before-drain boundary at reserve1 '+pickup,()=>{
  const f=fixture(species);if(pickup)f.level.prey=[{id:'meal',kind:'rabbit',x:6,y:5,boundRest:false}];
  const s=reserve(f.start(),1),next=f.engine.act(s,{type:'move',dx:1,dy:0}).state;
  expect(next.status).toBe(pickup?'playing':'caught');expect(next.hunger!.reserve).toBe(pickup?45:0);expect(next.deathCause).toBe(pickup?undefined:'starvation');expect(next.hunger!.expense).toBe(s.turn+1);expect(next.levelScore).toBe(pickup?45:0);conserved(next,f.level);
 });
 it(species+' starvation on Wait is immediate, silent, saved, retry restores entry not last reserve',()=>{
  const s=reserve(newGame(species,{version:13,difficulty:1,seeds}),1),n=act(s,{type:'wait'}).state;expect(n.status).toBe('caught');expect(n.deathCause).toBe('starvation');expect(soundForAction(s,n,{type:'wait'})).toBeNull();expect(decodeSave(JSON.stringify(n))).toEqual(n);
  const retry=act(n,{type:'retry'}).state;expect(retry.hunger).toEqual(freshHunger());expect(retry.retries).toBe(1);expect(settlement(retry).penalties).toBe(10);expect(retry.levelScore).toBe(0);expect(decodeSave(JSON.stringify(retry))).toEqual(retry);
 });
 it(species+' saturation overflow is separate from food score, multiplier never refills reserve',()=>{
  const s=newGame(species,{version:13,difficulty:50,seeds});refill(s,1000);expect(s.hunger).toEqual({entry:360,reserve:480,expense:0,overflow:880});expect(s.levelScore).toBe(0);expect(s.tally).toEqual({berry:0,seed:0,beetle:0});
 });
 it(species+' exits never block Hungry; Empty on exit loses before receipt and can retry',()=>{
  const f=fixture(species);for(const n of [1,2,HUNGER_SATED,HUNGER_SATED+1]){const s=reserve(f.start(),n);s.mouse={x:5,y:1};const next=f.engine.act(s,{type:'move',dx:0,dy:-1}).state;
   expect(next.status).toBe(n===1?'caught':species==='bear'&&n<=HUNGER_SATED?'home-hungry':'won');expect(next.completed).toHaveLength(n===1?0:1);expect(next.hunger!.reserve).toBe(n-1);
  }
 });
}
for(const n of [HUNGER_INITIAL,HUNGER_SATED,HUNGER_SATED-1,1])it('Wolf all legal diagonals at reserve '+n+'; exact hungry path collects both cells once',()=>{
 const f=fixture();f.level.prey=[{id:'first',kind:'rabbit',x:6,y:6,boundRest:false},{id:'second',kind:'moose',x:7,y:7}];const s=reserve(f.start(),n),path=f.engine.wolfPath(s,1,1)!;
 expect(path).toHaveLength(n<HUNGER_SATED?2:1);const out=f.engine.act(s,{type:'move',dx:1,dy:1}).state;expect(out.mouse).toEqual(path.at(-1));expect(out.levelScore).toBe(n<HUNGER_SATED?135:45);expect(out.hunger!.expense).toBe(s.turn+1);expect(out.facing).toBe('right');conserved(out,f.level);
});
for(const corner of ['rock','competitor','predator']as const)it('Wolf forbids '+corner+' corner cutting; Hungry stops at obstruction without jumping',()=>{
 const f=fixture();if(corner==='rock')f.level.tiles[5][6]='rock';else if(corner==='competitor')f.level.competitors=[{id:'block',kind:'wolf',x:6,y:5}];else f.level.snakes=[{id:'block',kind:'wolf',start:{x:6,y:5},patrol:[{x:6,y:5}]}];
 let s=reserve(f.start(),60);expect(f.engine.wolfPath(s,1,1)).toBeNull();expect(f.engine.act(s,{type:'move',dx:1,dy:1}).accepted).toBe(false);
 s=reserve(f.start(),60);f.level.tiles[5][3]='rock';expect(f.engine.wolfPath(s,-1,0)).toEqual([{x:4,y:5}]);expect(f.engine.act(s,{type:'move',dx:-1,dy:0}).state.mouse).toEqual({x:4,y:5});
});
it('Wolf hungry movement uses pre-action predator visibility, stopping before an unseen blocker',()=>{
 const f=fixture();f.level.tiles[4][6]='tree';f.level.snakes=[{id:'hidden',kind:'wolf',start:{x:7,y:3},patrol:[{x:7,y:3}]}];const s=reserve(f.start(),60);expect(f.engine.visibleTiles(s).has('7,3')).toBe(false);
 // Trees are traversable. Entering one does not authorize capture by the previously unseen animal.
 expect(f.engine.wolfPath(s,1,-1)).toEqual([{x:6,y:4}]);
 const n=f.engine.act(s,{type:'move',dx:1,dy:-1}).state;expect(n.mouse).toEqual({x:6,y:4});expect(n.status).toBe('playing');expect(n.levelScore).toBe(0);
});
it('Bear takes ALL landing and eight-neighbor meals before wildlife; stationary Wait never gathers',()=>{
 const f=fixture('bear');const cells=[-1,0,1].flatMap(dx=>[-1,0,1].map(dy=>({x:6+dx,y:5+dy}))).filter(p=>key(p)!=='5,5');
 f.level.food=cells.map((p,i)=>({...p,id:'f'+i,kind:'berry'}));let s=f.start();expect(f.engine.act(s,{type:'wait'}).state.levelScore).toBe(0);
 s=f.engine.act(s,{type:'move',dx:1,dy:0}).state;expect(s.levelScore).toBe(80);expect(s.tally.berry).toBe(8);expect(s.food).toEqual([]);expect(s.hunger!.reserve).toBe(439);conserved(s,f.level);
});
for(const obstacle of ['rock','competitor','predator','curled']as const)it('Bear diagonal Grab respects '+obstacle+' corner/occupancy/refuge',()=>{
 const f=fixture('bear');f.level.food=[{id:'meal',kind:'berry',x:7,y:6}];if(obstacle==='rock')f.level.tiles[5][7]='rock';else if(obstacle==='competitor')f.level.competitors=[{id:'r',kind:'bear',x:7,y:5}];else if(obstacle==='predator')f.level.snakes=[{id:'p',kind:'bear',start:{x:7,y:5},patrol:[{x:7,y:5}]}];else f.level.prey=[{id:'refuge',kind:'hedgehog',x:7,y:5,curlUntil:3,curlReadyTurn:4}];
 const n=f.engine.act(f.start(),{type:'move',dx:1,dy:0}).state;expect(n.tally.berry).toBe(0);
});
it('Bear Tall stays radius3 through rocks, not trees; no Climb',()=>{
 const f=fixture('bear');f.level.tiles[5][6]='rock';f.level.tiles[4][5]='tree';const s=f.start(),v=f.engine.visibleTiles(s);expect(v.has('7,5')).toBe(true);expect(v.has('5,3')).toBe(false);expect(v.has('9,5')).toBe(false);expect(f.engine.canClimb(s)).toBe(false);
});
it('Wolf prey recover every sixth turn, other modes do not; Rabbit Bound and Deer Vault save recovery',()=>{
 const f=fixture();f.level.prey=[{id:'rabbit',kind:'rabbit',x:5,y:3,boundRest:false},{id:'deer',kind:'deer',x:3,y:5,vaultRest:0},{id:'moose',kind:'moose',x:7,y:7}];let s=f.start();s.turn=5;
 expect(f.engine.planPrey(s).every(p=>p.to===null)).toBe(true);expect(f.engine.planPrey({...s,species:'bear'}).some(p=>p.to!==null)).toBe(true);
 s.turn=0;f.level.tiles[5][2]='rock';const plan=f.engine.planPrey(s).find(p=>p.kind==='deer')!;expect(plan.vaultRest).toBe(3);expect(plan.to).toEqual({x:1,y:5});s=f.engine.act(s,{type:'wait'}).state;expect(s.prey!.find(p=>p.kind==='deer')!.vaultRest).toBe(3);
});
it('Wolf sixth-turn rest cannot discharge an overlapping Bound/Vault recovery: pursuit remains strictly faster',()=>{
 const f=fixture();f.level.prey=[{id:'rabbit',kind:'rabbit',x:5,y:3,boundRest:true},{id:'deer',kind:'deer',x:3,y:5,vaultRest:3}];let s=f.start();s.turn=5;
 s=f.engine.act(s,{type:'wait'}).state;expect(s.prey![0].boundRest).toBe(true);expect(s.prey![1].vaultRest).toBe(3);expect(f.engine.planPrey(s).every(p=>p.to===null)).toBe(true);
 s=f.engine.act(s,{type:'wait'}).state;expect(s.prey![0].boundRest).toBe(false);expect(s.prey![1].vaultRest).toBe(2);
});
it('NPC Bear sees Tall3, rests every third action, Deer is prey, and old Wolf cadence is untouched',()=>{
 const f=fixture();f.level.snakes=[{id:'b',kind:'bear',start:{x:8,y:5},patrol:[{x:8,y:5},{x:1,y:1}]}];f.level.tiles[5][7]='rock';const s=f.start();s.species='deer';expect(f.engine.snakeSeesMouse(s,s.snakes[0])).toBe(true);s.turn=2;expect(f.engine.planSnakes(s)[0].resting).toBe(true);f.level.snakes[0].kind='wolf';expect(f.engine.snakeSeesMouse(s,s.snakes[0])).toBe(false);expect(f.engine.planSnakes(s)[0].resting).toBe(false);
});
it('NPC meals and three-turn returns preserve food identity without refilling hunger or score; player pickups never return',()=>{
 const s=newGame('bear',{version:13,difficulty:3,seeds}),l=levelOf(s),p=s.prey![0],h={...s.hunger!};expect(queueFoodReturn(s,p.id)).toBe(true);expect(s.foodReturns?.[0]).toMatchObject({id:p.id,readyTurn:3});expect(s.hunger).toEqual(h);expect(s.levelScore).toBe(0);
 for(let n=1;n<=3;n++){s.turn=n;returnFood(s,l,visibleTiles(s));if(n<3)expect(s.prey!.some(q=>q.id===p.id)).toBe(false);}expect(s.prey!.some(q=>q.id===p.id)).toBe(true);expect(s.hunger).toEqual(h);conserved(s,l);
});
it('supplied Bear original is preserved intact',()=>{expect(createHash('sha256').update(readFileSync('public/sprites/bear.webp')).digest('hex')).toBe('e1da632c2ecbc81eb2cf63adc089e50e7c209cca75370844ab0d22c16c1e5bab');});
for(const species of ['wolf','bear']as const)for(const hungry of [false,true])it(species+' real saved '+(hungry?'Hungry':'Sated')+' ending validates receipts and rejects corrupt carry',()=>{
 const {state:s}=apexEnding(species,hungry);expect(s.status).toBe(species==='bear'&&hungry?'home-hungry':'won');expect(decodeSave(JSON.stringify(s))).toEqual(s);
 const broken=structuredClone(s);broken.completed[0].hunger!.reserve--;expect(decodeSave(JSON.stringify(broken))).toBeNull();
 const wrong=structuredClone(s);wrong.status=wrong.status==='won'?'home-hungry':'won';
 if(species==='wolf'||hungry)expect(decodeSave(JSON.stringify(wrong))).toBeNull();
});
it('all fixed offline food-seeking witnesses replay; high-level Bear Gold + Sated survives metabolic expense',()=>{
 expect(routes.results).toHaveLength(5);
 const historical=createEngine(undefined,{historicalApex:true});
 for(const proof of routes.results){
  let s=historical.newGame(proof.species as Species,proof.trip as GeneratedTrip);
  for(const a of proof.actions){const next=historical.act(s,a as Action);expect(next.accepted).toBe(true);s=next.state;}
  expect(s.status).toBe(proof.ending);expect(settlement(s)).toEqual(proof.score);expect(s.hunger!.reserve).toBe(proof.reserve);expect(completionStar(s)).toBe(proof.star);expect(decodeSave(JSON.stringify(s))).toEqual(s);
  if(proof.species==='bear'){expect(s.status).toBe('won');expect(completionStar(s)).toBe('gold');expect(hungerLabel(s)).toBe('Sated');expect(settlement(s).expense).toBeGreaterThan(0);}
 }
},120000);
it('v13 Deer Bear pool is available from map2, never on peaceful map1, and never leaks to Moose or older versions',()=>{
 const kinds=new Set<string>();for(let seed=1;seed<=20;seed++){
  const m=generateApexTrip('deer',1,[seed,seed+21,seed+42]);expect(m[0].level.snakes).toEqual([]);for(const p of m[1].level.snakes)kinds.add(p.kind!);
 }
 expect(kinds).toEqual(new Set(['wolf','bear']));
 expect(generateApexTrip('moose',8,seeds).flatMap(m=>m.level.snakes).every(p=>p.kind==='wolf')).toBe(true);
 expect(generateThicketTrip('deer',8,seeds).flatMap(m=>m.level.snakes).every(p=>p.kind==='wolf')).toBe(true);
});
it('Bear grabs small prey but Deer is landing-only; playable diet never includes Moose',()=>{
 const f=fixture('bear');f.level.prey=[{id:'large',kind:'deer',x:7,y:5,vaultRest:0},{id:'small',kind:'rabbit',x:6,y:4,boundRest:false}];
 f.level.food=[{id:'under-deer',kind:'berry',x:7,y:5}];
 let s=f.start();const n=f.engine.act(s,{type:'move',dx:1,dy:0}).state;
 expect(n.tally.rabbit).toBe(1);expect(n.tally.berry).toBe(1);expect(n.tally.deer??0).toBe(0);expect(n.prey!.some(p=>p.id==='large')).toBe(true);
 s=f.start();s.mouse={x:6,y:5};expect(f.engine.grabTargets(s).some(p=>key(p)==='7,5')).toBe(true); // The berry is reachable, not its large occupant.
 s.food=[];expect(f.engine.grabTargets(s).some(p=>key(p)==='7,5')).toBe(false);
 expect(f.engine.act(s,{type:'move',dx:1,dy:0}).state.tally.deer).toBe(1);expect(NPC_DIETS.bear).not.toContain('moose');
});
it('Bear rival never reserves an adjacent Deer as a Grab meal; landing capture still works',()=>{
 const f=fixture('bear');f.level.start={x:2,y:2};f.level.competitors=[{id:'r',kind:'bear',x:6,y:6}];f.level.food=[{id:'first',kind:'berry',x:6,y:5},{id:'under-deer',kind:'berry',x:7,y:5}];f.level.prey=[{id:'large',kind:'deer',x:7,y:5,vaultRest:0}];
 let s=f.start();expect(f.engine.planCompetitors(s)[0].meals).toEqual(['first','under-deer']);
 const n=f.engine.act(s,{type:'wait'}).state;expect(n.foodReturns?.some(p=>p.id==='large')).toBe(false);expect(n.prey!.some(p=>p.id==='large')).toBe(true);
 f.level.food=[];f.level.prey[0].x=6;s=f.start();expect(f.engine.planCompetitors(s)[0].meals).toContain('large');expect(f.engine.act(s,{type:'wait'}).state.foodReturns?.some(p=>p.id==='large')).toBe(true);
});
it('Bear competitor collects eight-neighbor food into returns without player hunger refill',()=>{
 const f=fixture('bear');f.level.start={x:2,y:2};f.level.competitors=[{id:'r',kind:'bear',x:6,y:6}];f.level.food=[{id:'first',kind:'berry',x:6,y:5},{id:'diagonal',kind:'acorn',x:7,y:4}];
 const s=f.start(),plans=f.engine.planCompetitors(s);expect(plans[0].meals).toEqual(['first','diagonal']);const n=f.engine.act(s,{type:'wait'}).state;
 expect(n.levelScore).toBe(0);expect(n.hunger!.reserve).toBe(359);expect(n.foodReturns?.map(p=>p.id)).toEqual(['first','diagonal']);conserved(n,f.level);
});
const oldModes=['mouse','snake','squirrel','fox','owl','rabbit','raccoon','deer','bobcat','hedgehog','badger','moose']as const;
for(const species of oldModes)it(species+' frozen v12 maps survive v13; only current Deer predator pool changes',()=>{
 const old=generateThicketTrip(species,9,seeds).map(m=>m.level);expect(generatedLevels(species,{version:12,difficulty:9,seeds})).toEqual(old);
 const next=generateApexTrip(species,9,seeds).map(m=>m.level);if(species!=='deer')expect(next).toEqual(old);else for(let i=0;i<3;i++){expect(next[i].tiles).toEqual(old[i].tiles);expect(next[i].food).toEqual(old[i].food);expect(next[i].snakes.map(p=>({...p,kind:'wolf'}))).toEqual(old[i].snakes);}
});
for(const species of ['wolf','bear']as const)for(const difficulty of [1,25,98])it(species+' v14 actual-engine Sated/survival certificate at level '+difficulty+' carries reserve, retries, receipts and conserved saves',()=>{
 const trip=prepareTrip({species,difficulty,baseSeed:835111,exclude:[]}),maps=generatePlaytestTrip(species,difficulty,trip.seeds),proof=certifyApex(maps,trip);expect(proof.status).toBe('survived');expect(trip.version).toBe(14);expect(maps.map(m=>m.difficulty)).toEqual([difficulty,difficulty+1,difficulty+2]);
 let s=newGame(species,trip);expect(maximumScore(s)).toBeCloseTo(directScoreCeiling(species,difficulty,14),7);
 for(const map of maps){expect(map.level.snakes).toEqual([]);const items=[...map.level.food,...map.level.prey!];expect(items.every(p=>NPC_DIETS[species].includes(p.kind))).toBe(true);const stock=apexInventory(species,map.level.width,map.level.height);for(const [kind,n] of Object.entries(stock))expect(items.filter(p=>p.kind===kind)).toHaveLength(n!);}
 for(const a of proof.actions){const old=s;s=act(s,a).state;if(a.type==='continue'){expect(s.hunger!.entry).toBe(old.hunger!.reserve);const retry=act({...s,status:'caught'},{type:'retry'}).state;expect(retry.hunger).toEqual(freshHunger(s.hunger!.entry));}expect(decodeSave(JSON.stringify(s)),JSON.stringify({a,turn:s.turn,h:s.hunger,status:s.status})).toEqual(s);conserved(s,levelOf(s));}
 expect(s.status).toBe('won');expect(validHunger(s)).toBe(true);if(species==='bear')expect(hungerLabel(s)).toBe('Sated');
 const result=settlement(s);expect(result.expense).toBe(s.completed.reduce((n,r)=>n+r.turns,0));expect(result.exact).toBe(result.grossExact-result.expense);
 const memory=new Map<string,string>(),store={getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>{memory.set(k,v);},removeItem:(k:string)=>{memory.delete(k);}};recordBest(store,s);expect(unlockedLevel(store,species)).toBe(Math.min(98,difficulty+1));expect(loadBest(store,species,difficulty,14)).toBe(Math.max(0,Math.round(result.exact)));
 console.log('APEX witness',species,difficulty,JSON.stringify({turns:proof.turns,gross:result.raw,net:result.score,reserve:s.hunger!.reserve,star:completionStar(s),seeds:trip.seeds}));
},120000);
for(const grade of ['bronze','silver','gold']as const)it('Hungry Wolf reduces '+grade+' exactly one grade; zero-star victory advances without forging Bronze',()=>{
 const s=newGame('wolf',{version:13,difficulty:1,seeds});s.status='won';s.hunger!.reserve=119;const fraction=grade==='gold'?1:grade==='silver'?.6:0;
 s.completed=generatedLevels('wolf',s.trip!).map(l=>({levelId:l.id,food:{berry:0,seed:0,beetle:0},score:l.prey!.reduce((n,p)=>n+(p.kind==='rabbit'?45:p.kind==='deer'?60:90),0)*fraction,turns:1,hunger:{entry:360,reserve:119,expense:500,overflow:0}}));
 expect(completionStar(s)).toBe(grade==='gold'?'silver':grade==='silver'?'bronze':null);
 const mem=new Map<string,string>(),store={getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>{mem.set(k,v);},removeItem:(k:string)=>{mem.delete(k);}};recordBest(store,s);expect(unlockedLevel(store,'wolf')).toBe(2);expect(unlockedLevel(store,'bear')).toBe(1);expect(loadStar(store,'wolf',1)).toBe(completionStar(s));
 const bear={...s,species:'bear' as const,status:'home-hungry' as const};expect(completionStar(bear)).toBeNull();recordBest(store,bear);expect(unlockedLevel(store,'bear')).toBe(1);
});
for(const field of ['reserve','entry','expense','overflow']as const)it('reject corrupt hunger '+field+' and absence on v13; no hunger on old species',()=>{
 const s=newGame('wolf',{version:13,difficulty:1,seeds});s.hunger![field]++;expect(decodeSave(JSON.stringify(s))).toBeNull();delete s.hunger;expect(decodeSave(JSON.stringify(s))).toBeNull();const old=newGame();old.hunger=freshHunger();expect(decodeSave(JSON.stringify(old))).toBeNull();
 const forged=newGame('bear',{version:13,difficulty:1,seeds});forged.hunger!.reserve--;forged.hunger!.overflow++;expect(decodeSave(JSON.stringify(forged))).toBeNull();
});
