import {expect,it} from 'vitest';
import {createEngine,newGame,act,levelOf,visibleTiles,planSnakes,key,FOOD_KINDS} from '../../src/game/engine';
import {generateEncounterTrip} from '../../src/game/encounter-generator';
import {generateRocklandTrip} from '../../src/game/rockland-generator';
import {COMPETITOR_POOLS,PREDATOR_POOLS,NPC_DIETS,competitorCount,predatorEats,weighted} from '../../src/game/encounter-rules';
import {random} from '../../src/calibration/random';
import {queueFoodReturn,returnFood} from '../../src/game/food-return';
import {decodeSave} from '../../src/game/storage';
import {soundForAction} from '../../src/sounds';
import {queuePreyReturn} from '../../src/game/prey-return';
import {validEncounterState} from '../../src/game/encounter-storage';
import type {Level,Species,PredatorKind,GameState,Action} from '../../src/game/types';
// Frozen v11 roster: later modes have their own versioned generator acceptance.
const species:Species[]=['mouse','snake','squirrel','fox','owl','rabbit','raccoon','deer','bobcat'],seeds=[734111,734222,734333];
function fixture(player:Species='fox'){
 const level:Level={id:'wildlife-v8-encounters-test',name:'Encounters',subtitle:'',intro:'',width:18,height:18,start:{x:13,y:13},exits:[{x:1,y:0}],food:[],beetles:[],prey:[],snakes:[],competitors:[],tiles:Array.from({length:18},(_,y)=>Array.from({length:18},(_,x)=>!x||!y||x===17||y===17?'rock':'ground'))};level.tiles[0][1]='exit';
 const engine=createEngine({mouse:[level],snake:[level],...Object.fromEntries(species.map(s=>[s,[level]]))});
 const rival=(kind:Species,x=5,y=5,id='rival')=>level.competitors!.push({id,kind,x,y,...(kind==='rabbit'?{boundRest:false}:kind==='deer'?{vaultRest:0}:kind==='squirrel'?{climbed:false}:{})});
 const predator=(kind:PredatorKind,x=4,y=5,id='hunter')=>level.snakes.push({id,kind,start:{x,y},patrol:[{x,y},{x:1,y:1}]});
 return {level,engine,rival,predator,start:()=>engine.newGame(player)};
}
function conserve(s:GameState,l:Level){
 for(const kind of FOOD_KINDS){const original=l.food.filter(p=>p.kind===kind).length+(kind==='beetle'?l.beetles.length:(l.prey??[]).filter(p=>p.kind===kind).length);
 expect(s.food.filter(p=>p.kind===kind).length+(kind==='beetle'?s.beetles.length:(s.prey??[]).filter(p=>p.kind===kind).length)+(s.foodReturns??[]).filter(p=>p.kind===kind).length+(s.preyReturns??[]).filter(p=>p.kind===kind).length+(s.tally[kind]??0)).toBe(original);}
 const actors=[...s.snakes,...s.competitors??[],...s.prey??[],...s.beetles];expect(new Set(actors.map(key)).size).toBe(actors.length);
}
for(const animal of species)it(animal+' v11 preserves v10 terrain and every food identity/value, with peaceful d1 and seeded weighted populations',()=>{
 for(const difficulty of [1,8,13]){
  const old=generateRocklandTrip(animal,difficulty,seeds),now=generateEncounterTrip(animal,difficulty,seeds);
  expect(generateEncounterTrip(animal,difficulty,seeds)).toEqual(now);
  for(const [i,m]of now.entries()){
   const a=old[i].level,b=m.level;expect({...b,id:a.id,snakes:a.snakes,competitors:undefined}).toEqual(a);
   expect(m.foodValue).toBe(old[i].foodValue);expect(m.profile.predators).toBe(m.difficulty===1?0:a.snakes.length);
   expect(b.competitors).toHaveLength(competitorCount(m.difficulty));
   expect(b.snakes.every(p=>PREDATOR_POOLS[animal].some(([s])=>s===p.kind))).toBe(true);
   for(const c of b.competitors!){expect(COMPETITOR_POOLS[animal].some(([s])=>s===c.kind)).toBe(true);expect(NPC_DIETS[c.kind].some(k=>[...a.food,...a.prey??[],...a.beetles.map(p=>({...p,kind:'beetle'}))].some(p=>p.kind===k))).toBe(true);}
  }
  const save=newGame(animal,{version:11,difficulty,seeds});expect(decodeSave(JSON.stringify(save))).toEqual(save);
  const legacy=newGame(animal,{version:10,difficulty,seeds});expect(decodeSave(JSON.stringify(legacy))).toEqual(legacy);
 }
},30000);
it('every weighted entry is available at every nonempty count, draws replace, seeds vary deterministically',()=>{
 for(const animal of species)for(const pool of [PREDATOR_POOLS[animal],COMPETITOR_POOLS[animal]]){
  expect(pool.reduce((n,p)=>n+p[1],0)).toBe(100);
  const rng=random(123),draws=Array.from({length:1000},()=>weighted(pool,rng));
  expect(new Set(draws)).toEqual(new Set(pool.map(p=>p[0])));expect(draws.some((p,i)=>i>0&&draws[i-1]===p)).toBe(true);
 }
 const types=new Set(Array.from({length:10},(_,i)=>generateEncounterTrip('rabbit',3,[i+1,i+101,i+201])[0].level.snakes[0].kind));
 expect(types.size).toBeGreaterThan(1);expect(types.has('wolf')).toBe(true);
});
for(const player of species)it(player+' cannot enter a harmless competitor or gain food by waiting against it',()=>{
 const f=fixture(player);f.rival(COMPETITOR_POOLS[player][0][0],14,13);const s=f.start();
 expect(f.engine.canMove(s,1,0)).toBe(false);expect(f.engine.act(s,{type:'move',dx:1,dy:0})).toEqual({state:s,accepted:false});
 const next=f.engine.act(s,{type:'wait'}).state;expect(next.levelScore).toBe(0);expect(next.status).toBe('playing');expect(next.competitors).toHaveLength(1);
});
for(const [player,kind,food]of [['mouse','squirrel','berry'],['squirrel','mouse','berry'],['rabbit','deer','clover'],['deer','rabbit','shoots'],['fox','raccoon','berry'],['raccoon','raccoon','egg']]as const)it(player+' competitor '+kind+' consumes only shared static food silently before its offscreen same-identity return',()=>{
 const f=fixture(player);f.rival(kind);f.level.tiles[5][6]='grass';f.level.food=[{id:'meal',kind:food,x:6,y:5}];const s=f.start();
 expect(f.engine.planCompetitors(s)[0].to).toEqual({x:6,y:5});let next=f.engine.act(s,{type:'wait'}).state;
 expect(next.food).toEqual([]);expect(next.foodReturns).toEqual([{id:'meal',kind:food,readyTurn:4}]);expect(soundForAction(s,next,{type:'wait'})).toBeNull();conserve(next,f.level);
 next.competitors=[]; // Eater removal must not own or cancel queued food.
 for(const turn of [2,3]){next.turn=turn;returnFood(next,f.level,new Set());expect(next.food).toEqual([]);}
 next.turn=4;returnFood(next,f.level,new Set(f.level.tiles.flatMap((r,y)=>r.map((_,x)=>key({x,y})))));expect(next.food).toEqual([]);
 returnFood(next,f.level,new Set());expect(next.food.map(p=>[p.id,p.kind])).toEqual([['meal',food]]);expect(next.foodReturns).toBeUndefined();conserve(next,f.level);
});
for(const [player,hunter,kind]of [['mouse','mouse','beetle'],['snake','bobcat','mouse'],['fox','owl','rabbit'],['owl','fox','snake'],['bobcat','fox','squirrel']]as const)it(hunter+' catches '+kind+' as real food, not an occupancy conflict',()=>{
 const f=fixture(player);f.rival(hunter);if(kind==='beetle')f.level.beetles=[{id:'meal',x:6,y:5}];else f.level.prey=[{id:'meal',kind,x:6,y:5,...(kind==='rabbit'?{boundRest:false}:kind==='squirrel'?{climbed:false}:{})}];
 const s=f.start(),n=f.engine.act(s,{type:'wait'}).state;expect(n.foodReturns?.map(p=>p.id)).toEqual(['meal']);expect(n.competitors![0]).toMatchObject({x:6,y:5});expect(n.levelScore).toBe(0);conserve(n,f.level);
});
it('two simultaneous competitors cannot eat the same identity or share a cell',()=>{
 const f=fixture('mouse');f.rival('mouse',5,5,'a');f.rival('mouse',7,5,'b');f.level.food=[{id:'meal',kind:'berry',x:6,y:5}];const n=f.engine.act(f.start(),{type:'wait'}).state;
 expect(n.foodReturns).toHaveLength(1);conserve(n,f.level);
});
it('a Rabbit-map Wolf eats Fox permanently, preventing its later action and never rewarding or returning it',()=>{
 const f=fixture('rabbit');f.predator('wolf');f.predator('fox',5,5,'fox');let s=f.start();s.snakes[0].lastSeen={x:5,y:5};s.snakes[0].quarry={id:'fox',actor:'predator'};
 expect(f.engine.planSnakes(s)[0].quarry).toEqual({id:'fox',actor:'predator'});s=f.engine.act(s,{type:'wait'}).state;
 expect(s.snakes.map(p=>p.id)).toEqual(['hunter']);expect(s.removedPredators).toEqual(['fox']);expect(s.foodReturns).toBeUndefined();expect(s.levelScore).toBe(0);
 expect(validEncounterState(s,f.level)).toBe(true);
 for(let i=0;i<5;i++)s=f.engine.act(s,{type:'wait'}).state;expect(s.snakes).toHaveLength(1);
});
it('predator diversion eats an eligible rival permanently while its earlier meal still returns',()=>{
 const f=fixture('fox');f.rival('raccoon');f.level.food=[{id:'meal',kind:'berry',x:5,y:5}];f.predator('wolf');let s=f.start();queueFoodReturn(s,'meal');s.snakes[0].lastSeen={x:5,y:5};s.snakes[0].quarry={id:'rival',actor:'competitor'};
 s=f.engine.act(s,{type:'wait'}).state;expect(s.competitors).toEqual([]);expect(s.removedCompetitors).toEqual(['rival']);expect(s.foodReturns).toHaveLength(1);expect(validEncounterState(s,f.level)).toBe(true);
 for(let i=0;i<3;i++)s=f.engine.act(s,{type:'wait'}).state;expect(s.food.map(p=>p.id)).toEqual(['meal']);expect(s.removedCompetitors).toEqual(['rival']);conserve(s,f.level);
});
it('a Fox cannot hunt adult Deer, nor any predator an arbitrary competitor',()=>{
 const f=fixture('rabbit');f.predator('fox');f.rival('deer');const s=f.start();expect(f.engine.planSnakes(s)[0].quarry).toBeUndefined();expect(predatorEats('fox','deer')).toBe(false);
 const n=f.engine.act(s,{type:'wait'}).state;expect(n.competitors).toHaveLength(1);conserve(n,f.level);
});
it('climbed Squirrel and rock Bobcat refuges protect against the correct hunters, not Owl',()=>{
 for(const [hunter,victim,terrain,climbed,edible]of [['fox','squirrel','tree',true,false],['owl','squirrel','tree',true,true],['wolf','bobcat','rock',false,false]]as const){
  const f=fixture('mouse');f.predator(hunter);f.rival(victim);f.level.tiles[5][5]=terrain;const s=f.start();if(climbed)s.competitors![0].climbed=true;
  expect(!!f.engine.planSnakes(s)[0].quarry).toBe(edible);
 }
});
it('competitor snake commits Ambush, hides from NPC hunters, and returns its mouse meal',()=>{
 const f=fixture('snake');f.rival('snake');f.level.tiles[5][5]='grass';f.level.prey=[{id:'meal',kind:'mouse',x:7,y:5}];let s=f.start();
 expect(f.engine.planCompetitors(s)[0].ambush?.action).toBe('hide');s=f.engine.act(s,{type:'wait'}).state;expect(s.competitors![0].ambush).toBeDefined();
 s.prey![0].x=6;s.prey![0].y=5;const p=f.engine.planCompetitors(s)[0];expect(p.ambush?.action).toBe('strike');s=f.engine.act(s,{type:'wait'}).state;expect(s.foodReturns?.[0].id).toBe('meal');expect(s.competitors![0].ambush).toBeUndefined();
});
it('Rabbit rivals Bound away from Wolf then recover, Deer Vaults rocks, and harmless player does not cause flight',()=>{
 const f=fixture('deer');f.rival('rabbit');f.predator('wolf');let s=f.start(),p=f.engine.planCompetitors(s)[0];expect(p.path).toHaveLength(2);s=f.engine.act(s,{type:'wait'}).state;expect(s.competitors![0].boundRest).toBe(true);expect(f.engine.planCompetitors(s)[0].path.length).toBeLessThanOrEqual(1);
 const d=fixture('rabbit');d.rival('deer');d.predator('wolf');d.level.tiles[5][6]='rock';d.level.tiles[4][5]='rock';d.level.tiles[6][5]='rock';d.level.tiles[3][5]='rock';d.level.tiles[7][5]='rock';const ds=d.start();expect(d.engine.planCompetitors(ds)[0].to).toEqual({x:7,y:5});expect(d.engine.act(ds,{type:'wait'}).state.competitors![0].vaultRest).toBe(3);
});
it('Pounce, Swoop, Bound, Vault, Squeeze and Grab cannot cross or eat competitors',()=>{
 for(const player of ['snake','owl','rabbit']as const){const f=fixture(player);f.rival('mouse',14,13);f.level.prey=[{id:'food',kind:'mouse',x:15,y:13}];const s=f.start();s.stillTurns=2;
  expect(player==='snake'?f.engine.pouncePath(s,2,0):player==='owl'?f.engine.swoopPath(s,2,0):f.engine.boundPath(s,2,0)).toBeNull();}
 const d=fixture('deer');d.level.tiles[13][14]='rock';d.rival('rabbit',15,13);expect(d.engine.vaultPath(d.start(),2,0)).toBeNull();
 const m=fixture('mouse');m.level.tiles[13][14]='rock';m.level.tiles[14][13]='rock';m.rival('mouse',14,14);expect(m.engine.canMove(m.start(),1,1)).toBe(false);
 const r=fixture('raccoon');r.rival('fox',14,12);r.level.food=[{id:'food',kind:'berry',x:14,y:12}];const n=r.engine.act(r.start(),{type:'move',dx:0,dy:-1}).state;expect(n.tally.berry).toBe(0);expect(n.competitors).toHaveLength(1);
});
it('Distract accepts a visible rival, costs no turn, changes its direction and leaves other commitments intact',()=>{
 const f=fixture('fox');f.rival('bobcat',12,13);f.level.prey=[{id:'meal',kind:'mouse',x:11,y:13}];const s=f.start(),before=f.engine.planCompetitors(s)[0];const n=f.engine.act(s,{type:'distract',actor:'competitor',id:'rival'});
 expect(n.accepted).toBe(true);expect(n.state.turn).toBe(0);expect(n.state.distracted).toEqual({id:'rival',actor:'competitor'});expect(f.engine.planCompetitors(n.state)[0].to).not.toEqual(before.to);expect(f.engine.planSnakes(n.state)).toEqual(f.engine.planSnakes(s));
 expect(f.engine.act(n.state,{type:'distract',actor:'competitor',id:'rival'}).accepted).toBe(false);
});
for(const animal of species)it(animal+' random committed actions retain conservation, deterministic reload, population ledgers and retry',()=>{
 let s=newGame(animal,{version:11,difficulty:8,seeds}),rng=random(57);
 for(let i=0;i<90;i++){
  const l=levelOf(s);conserve(s,l);expect(decodeSave(JSON.stringify(s)),JSON.stringify({animal,i,s})).toEqual(s);
  expect(planSnakes(structuredClone(s))).toEqual(planSnakes(s));
  if(s.status==='won')break;
  const options:Action[]=[{type:'wait'},...[{dx:0,dy:-1},{dx:1,dy:0},{dx:0,dy:1},{dx:-1,dy:0}].map(p=>({type:'move' as const,...p}))];
  const action:Action=s.status==='caught'?{type:'retry'}:s.status==='between'?{type:'continue'}:options[Math.floor(rng()*options.length)];
  s=act(s,action).state;
 }
 const before=newGame(animal,{version:11,difficulty:8,seeds}),retry=act({...s,status:'caught'},{type:'retry'}).state;
 expect(retry.competitors).toEqual(before.competitors);expect(retry.foodReturns).toBeUndefined();expect(retry.removedPredators).toBeUndefined();expect(retry.removedCompetitors).toBeUndefined();
},30000);
it('visible hunters diverted to competitors still catch an incidental player; unseen hunters stop short',()=>{
 for(const hidden of [false,true]){
  const f=fixture('fox');f.predator('wolf',4,5);f.rival('raccoon',6,5);const s=f.start();s.mouse={x:5,y:6};
  s.snakes[0].lastSeen={x:6,y:5};s.snakes[0].quarry={id:'rival',actor:'competitor'};
  if(hidden)f.level.tiles[6][4]='rock';
  expect(f.engine.visibleTiles(s).has('4,5')).toBe(!hidden);
  const plan=f.engine.planSnakes(s)[0];expect(plan.quarry?.id).toBe('rival');expect(plan.to).toEqual({x:5,y:5});
  const n=f.engine.act(s,{type:'move',dx:0,dy:-1}).state;expect(n.status).toBe(hidden?'playing':'caught');
  if(hidden)expect(n.snakes[0]).toMatchObject({x:4,y:5});
 }
});
it('climbing the player cannot cancel a Fox meal of a competitor, and Distract grants no prey immunity',()=>{
 const f=fixture('squirrel');f.predator('fox');f.rival('mouse');const s=f.start();f.level.tiles[13][13]='tree';s.climbed=true;s.snakes[0].lastSeen={x:5,y:5};s.snakes[0].quarry={id:'rival',actor:'competitor'};
 const n=f.engine.act(s,{type:'wait'}).state;expect(n.removedCompetitors).toEqual(['rival']);expect(n.snakes[0]).toMatchObject({x:5,y:5});
 const g=fixture('fox');g.predator('owl',12,13);g.level.prey=[{id:'meal',kind:'mouse',x:11,y:13}];const before=g.start();before.snakes[0].quarry={id:'meal',actor:'prey'};before.snakes[0].lastSeen={x:11,y:13};const distracted=g.engine.act(before,{type:'distract',actor:'prey',id:'meal'}).state;
 const after=g.engine.act(distracted,{type:'wait'}).state;expect(after.foodReturns?.some(p=>p.id==='meal')).toBe(true);
});
it('Falcon captures an edible competitor permanently but cannot eat an arbitrary rival or sheltered Owl',()=>{
 for(const kind of ['owl','bobcat','fox']as const)for(const tree of [false,true]){
  const f=fixture('owl');f.predator('falcon',4,5);f.rival(kind);if(tree)f.level.tiles[5][5]='tree';
  const s=f.start();s.snakes[0].heading={x:1,y:0};s.snakes[0].flightSteps=1;
  const n=f.engine.act(s,{type:'wait'}).state;
  if(kind==='owl'&&!tree){expect(n.competitors).toEqual([]);expect(n.removedCompetitors).toEqual(['rival']);}
  else expect(n.competitors).toHaveLength(1);
  expect(n.foodReturns).toBeUndefined();expect(n.levelScore).toBe(0);conserve(n,f.level);
 }
});
it('food animals flee local competitor hunters, but rock Bobcat and concealed Snake stay hidden from them',()=>{
 for(const hidden of [false,true]){
  const f=fixture('fox');f.rival('bobcat');f.level.prey=[{id:'meal',kind:'mouse',x:7,y:5}];if(hidden)f.level.tiles[5][5]='rock';
  const s=f.start(),p=f.engine.planPrey(s)[0];expect(p.seesPlayer).toBe(false);
  if(!hidden){expect(p.to).not.toBeNull();expect(Math.abs(p.to!.x-5)+Math.abs(p.to!.y-5)).toBeGreaterThan(2);}
  else expect(f.engine.planPrey(s)).toEqual(f.engine.planPrey({...s,competitors:[]}));
 }
});
it('a food Squirrel retains its climbed refuge against a nearby ground competitor even with a distant player',()=>{
 const f=fixture('fox');f.rival('fox');f.level.tiles[5][6]='tree';f.level.prey=[{id:'meal',kind:'squirrel',x:6,y:5,climbed:true}];let s=f.start();
 expect(f.engine.planPrey(s)[0].climbed).toBe(true);s=f.engine.act(s,{type:'wait'}).state;expect(s.prey![0].climbed).toBe(true);expect(s.foodReturns).toBeUndefined();
});
it('rival food search ignores unseen food and cancels a meal when player priority removes its identity',()=>{
 const f=fixture('raccoon');f.rival('fox',10,13);f.level.food=[{id:'meal',kind:'berry',x:11,y:13}];const s=f.start();
 const plan=f.engine.planCompetitors(s)[0];expect(plan.to).toEqual({x:11,y:13});
 const n=f.engine.act(s,{type:'move',dx:-1,dy:0}).state;expect(n.tally.berry).toBe(1);expect(n.foodReturns).toBeUndefined();expect(n.competitors![0]).toMatchObject({x:10,y:13});
 const g=fixture('mouse');g.rival('mouse');const empty=g.start(),before=g.engine.planCompetitors(empty);g.level.food=[{id:'far',kind:'berry',x:15,y:15}];const food=g.start();expect(g.engine.planCompetitors(food)).toEqual(before);
});
it('v11 saved generic meals validate identities, relocation, delays and independent population removal; v10 rejects them',()=>{
 const s=newGame('fox',{version:11,difficulty:8,seeds});for(const id of [s.food[0].id,s.prey![0].id])expect(queueFoodReturn(s,id)).toBe(true);
 expect(decodeSave(JSON.stringify(s))).toEqual(s);const duplicate=structuredClone(s);duplicate.foodReturns!.push({...duplicate.foodReturns![0]});expect(decodeSave(JSON.stringify(duplicate))).toBeNull();
 const future=structuredClone(s);future.foodReturns![0].readyTurn=99;expect(decodeSave(JSON.stringify(future))).toBeNull();
 const missing=structuredClone(s);missing.competitors!.pop();expect(decodeSave(JSON.stringify(missing))).toBeNull();
 const old=newGame('fox',{version:10,difficulty:8,seeds});old.foodReturns=s.foodReturns;expect(decodeSave(JSON.stringify(old))).toBeNull();
 const legacy=newGame('fox',{version:10,difficulty:8,seeds});expect(queuePreyReturn(legacy,legacy.prey![0].id)).toBe(true);expect(decodeSave(JSON.stringify(legacy))).toEqual(legacy);
 s.turn=3;returnFood(s,levelOf(s),visibleTiles(s));expect(s.foodReturns).toBeUndefined();expect(decodeSave(JSON.stringify(s))).toEqual(s);
});
