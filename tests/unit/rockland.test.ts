import { generatePlaytestTrip,browseInventory } from '../../src/game/playtest-generator';
import {expect,it} from 'vitest';
import {act,createEngine,newGame,levelOf,visibleTiles,key,FOOD_KINDS} from '../../src/game/engine';
import {onRock,tall} from '../../src/game/rock-rules';
import {generateRocklandTrip,rocklandInventory} from '../../src/game/rockland-generator';
import {generateForagerTrip} from '../../src/game/raccoon-generator';
import {prepareTrip} from '../../src/game/prepare-trip';
import {certifyTrip} from '../../src/calibration/direct-viability';
import {decodeSave,recordBest,loadBest,unlockedLevel} from '../../src/game/storage';
import {maximumScore} from '../../src/game/awards';
import {directScoreCeiling} from '../../src/game/scoring';
import {generatedLevels} from '../../src/game/generated';
import {soundForAction} from '../../src/sounds';
import type {Action,Level,Species} from '../../src/game/types';
const seeds=[734111,734222,734333];
function fixture(species:Species='deer'){
 const level:Level={id:'wildlife-v8-rockland-fixture',name:'Rockland',subtitle:'',intro:'',width:16,height:16,start:{x:7,y:7},exits:[{x:1,y:0}],food:[],beetles:[],prey:[],snakes:[],tiles:Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>!x||!y||x===15||y===15?'rock':'ground'))};level.tiles[0][1]='exit';
 const engine=createEngine({mouse:[level],snake:[level],deer:[level],bobcat:[level],fox:[level],squirrel:[level],rabbit:[level]});
 return {level,engine,start:()=>engine.newGame(species)};
}
for(const species of ['mouse','snake','squirrel','fox','owl','rabbit','raccoon'] as const)it(species+' v10 preserves v9 maps and saved trips',()=>{
 for(const difficulty of [1,13,98]){
  expect(generateRocklandTrip(species,difficulty,seeds)).toEqual(generateForagerTrip(species,difficulty,seeds));
  const s=newGame(species,{version:9,difficulty,seeds});expect(decodeSave(JSON.stringify(s))).toEqual(s);
 }
},30000);
for(const species of ['deer','bobcat'] as const)for(const difficulty of [1,13,98])it(species+' certified three-map journey, accounting and saves through '+(difficulty+2),()=>{
 const trip=prepareTrip({species,difficulty,baseSeed:734111,exclude:[]}),maps=generatePlaytestTrip(species,difficulty,trip.seeds),proof=certifyTrip(maps,trip);
 expect(trip.version).toBe(18);expect(proof.status).toBe('survived');
 for(const m of maps){
  const inventory=(species==='deer'?browseInventory:rocklandInventory)(species,m.level.width,m.level.height);
  for(const kind of FOOD_KINDS)expect(m.level.food.filter(p=>p.kind===kind).length+(m.level.prey??[]).filter(p=>p.kind===kind).length).toBe(inventory[kind]??0);
  expect(m.level.snakes.every(p=>p.kind==='wolf'||species==='deer'&&p.kind==='bear')).toBe(true);
 }
 if(difficulty===1)expect(maps.map(m=>m.level.snakes.length)).toEqual([0,1,1]);
 let s=newGame(species,trip);expect(maximumScore(s)).toBeCloseTo(directScoreCeiling(species,difficulty,14),7);
 for(const a of proof.actions){const t=act(s,a);expect(t.accepted).toBe(true);s=t.state;expect(decodeSave(JSON.stringify(s))).toEqual(s);}
 expect(s.status).toBe('won');
 const map=new Map<string,string>(),store={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);},removeItem:(k:string)=>{map.delete(k);}};
 recordBest(store,s);expect(loadBest(store,species,difficulty,10)).toBeGreaterThanOrEqual(0);expect(unlockedLevel(store,species)).toBe(Math.min(98,difficulty+1));expect(unlockedLevel(store,'fox')).toBe(1);
 expect(()=>generatedLevels(species,{...trip,version:9})).toThrow('Invalid generated trip');
 const explored=newGame(species,trip),l=levelOf(explored);explored.seen=l.tiles.flatMap((row,y)=>row.map((_,x)=>key({x,y})));
 expect(JSON.stringify(explored).length).toBeLessThan(100000);expect(decodeSave(JSON.stringify(explored))).toEqual(explored);
},difficulty===98?60000:30000); // Retain every generated journey/save assertion; bound maximum-map replay separately.
for(const [dx,dy] of [[0,-2],[2,0],[0,2],[-2,0]])it('Deer Vault '+dx+','+dy+' skips rock, collects landing, turns once and recharges after three ordinary turns',()=>{
 const {level,engine,start}=fixture(),landing={x:7+dx,y:7+dy};level.tiles[7+dy/2][7+dx/2]='rock';level.food=[{id:'leaf',kind:'leaves',...landing}];const s=start(),a:Action={type:'vault',dx,dy};
 expect(engine.vaultPath(s,dx,dy)).toEqual([landing]);let next=engine.act(s,a).state;expect(next.mouse).toEqual(landing);expect(next.turn).toBe(1);expect(next.vaultRest).toBe(3);expect(next.tally.leaves).toBe(1);expect(soundForAction(s,next,a)).toBe('crunch');
 for(const remaining of [2,1,0]){expect(engine.vaultPath(next,-dx,-dy)).toBeNull();next=engine.act(next,{type:'wait'}).state;expect(next.vaultRest).toBe(remaining);}
 expect(engine.vaultPath(next,-dx,-dy)).toEqual([s.mouse]);expect(engine.act(next,{type:'vault',dx:-dx,dy:-dy}).state.mouse).toEqual(s.mouse);
});
for(const tile of ['ground','grass','tree','exit'] as const)it('Vault can land on '+tile,()=>{
 const {level,engine,start}=fixture();level.tiles[7][8]='rock';level.tiles[7][9]=tile;
 const s=start(),a:Action={type:'vault',dx:2,dy:0},t=engine.act(s,a);expect(t.accepted).toBe(true);expect(t.state.mouse).toEqual({x:9,y:7});expect(t.state.turn).toBe(1);expect(soundForAction(s,t.state,a)).toBe('footstep');
 if(tile==='exit'){expect(t.state.status).toBe('won');expect(t.state.completed).toHaveLength(1);}
});
for(const tile of ['ground','grass','tree','exit'] as const)it('Vault cannot jump '+tile,()=>{
 const {level,engine,start}=fixture();level.tiles[7][8]=tile;const s=start();expect(engine.act(s,{type:'vault',dx:2,dy:0})).toEqual({state:s,accepted:false});
});
it('Vault rejects boundaries, blocked/occupied landings and intermediate animals without spending cooldown',()=>{
 const {level,engine,start}=fixture();level.tiles[7][8]='rock';const s=start();
 for(const actor of ['predator','prey','beetle'] as const)for(const x of [8,9]){
  const t=structuredClone(s);if(actor==='predator')t.snakes=[{id:'w',x,y:7,patrolIndex:0,lastSeen:null,searchTurns:0,alert:false}];else if(actor==='prey')t.prey=[{id:'m',kind:'mouse',x,y:7}];else t.beetles=[{id:'b',x,y:7}];
  expect(engine.act(t,{type:'vault',dx:2,dy:0})).toEqual({state:t,accepted:false});
 }
 level.tiles[7][9]='rock';expect(engine.vaultPath(s,2,0)).toBeNull();level.tiles[7][9]='ground';
 for(const [dx,dy] of [[1,1],[1,0],[3,0],[2.5,0],[0,0]])expect(engine.act(s,{type:'vault',dx,dy})).toEqual({state:s,accepted:false});
 s.mouse={x:1,y:7};expect(engine.vaultPath(s,-2,0)).toBeNull();
});
for(const hidden of [false,true])it('Vault capture permission uses pre-action tall sight, tree occlusion='+hidden,()=>{
 const {level,engine,start}=fixture();level.tiles[7][8]='rock';if(hidden)level.tiles[6][8]='tree';
 level.snakes=[{id:'w',kind:'wolf',start:{x:9,y:6},patrol:[{x:9,y:6},{x:9,y:7}]}];
 const s=start();s.snakes[0].lastSeen={x:9,y:7};s.seen=level.tiles.flatMap((row,y)=>row.map((_,x)=>key({x,y})));
 expect(engine.visibleTiles(s).has('9,6')).toBe(!hidden);expect(engine.planSnakes(s)[0].to).toEqual({x:9,y:7});
 const next=engine.act(s,{type:'vault',dx:2,dy:0}).state;expect(next.mouse).toEqual({x:9,y:7});expect(next.status).toBe(hidden?'playing':'caught');
 if(hidden){expect(next.snakes[0]).toMatchObject({x:9,y:6});expect(engine.act(next,{type:'wait'}).state.status).toBe('caught');}
});
it('Vault cooldown ignores invalid actions; retries reset it and other species cannot Vault',()=>{
 const {level,engine,start}=fixture();level.tiles[7][8]='rock';const d=engine.act(start(),{type:'vault',dx:2,dy:0}).state;
 for(const a of [{type:'vault',dx:-2,dy:0},{type:'move',dx:-1,dy:0},{type:'hide'},{type:'climb'}] as Action[])expect(engine.act(d,a)).toEqual({state:d,accepted:false});
 d.status='caught';expect(engine.act(d,{type:'retry'}).state.vaultRest).toBe(0);
 const b=engine.newGame('bobcat');expect(engine.act(b,{type:'vault',dx:2,dy:0})).toEqual({state:b,accepted:false});
});
for(const species of ['deer','bobcat'] as const)it(species+' tall sight ignores rocks, not trees, without changing its radius',()=>{
 const {level,engine,start}=fixture(species);if(species==='bobcat')level.tiles[7][7]='rock';level.tiles[7][8]='rock';const s=start();
 expect(tall(s,level)).toBe(true);expect(engine.visibleTiles(s).has('10,7')).toBe(true);expect(engine.visibleTiles(s).has('11,7')).toBe(false);
 level.tiles[7][8]='tree';expect(engine.visibleTiles(s).has('9,7')).toBe(false);
 level.tiles[7][8]='rock';level.tiles[6][7]='tree';expect(engine.visibleTiles(s).has('8,6')).toBe(false);
 if(species==='bobcat'){level.tiles[7][7]='ground';expect(tall(s,level)).toBe(false);expect(engine.visibleTiles(s).has('9,7')).toBe(false);}
});
for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]])it('Bobcat Scramble '+dx+','+dy+' is a normal one-turn cardinal step, including rock to rock',()=>{
 const {level,engine,start}=fixture('bobcat');level.tiles[7+dy][7+dx]='rock';level.tiles[7+2*dy][7+2*dx]='rock';const s=start(),a:Action={type:'move',dx,dy};
 const first=engine.act(s,a).state;expect(onRock(first,level)).toBe(true);expect(first.turn).toBe(1);expect(soundForAction(s,first,a)).toBe('footstep');
 const next=engine.act(first,a).state;expect(next.mouse).toEqual({x:7+2*dx,y:7+2*dy});expect(next.turn).toBe(2);expect(next.hidden).toBe(false);expect(next.climbed).toBeUndefined();
 expect(engine.act(next,{type:'move',dx:dy||1,dy:dx||1}).accepted).toBe(false);
 const down=engine.act(next,{type:'move',dx,dy}).state;expect(onRock(down,level)).toBe(false);
});
it('Scramble cannot enter boundary rocks, and grants no climbing, hiding or pounce',()=>{
 const {engine,start}=fixture('bobcat');for(const [x,y,dx,dy]of[[1,7,-1,0],[14,7,1,0],[7,1,0,-1],[7,14,0,1]]){const s=start();s.mouse={x,y};expect(engine.canMove(s,dx,dy)).toBe(false);}
 const s=start();for(const a of [{type:'climb'},{type:'hide'},{type:'pounce',dx:2,dy:0},{type:'bound',dx:2,dy:0}] as Action[])expect(engine.act(s,a)).toEqual({state:s,accepted:false});
});
for(const kind of ['mouse','squirrel','rabbit']as const)it('rock Bobcat is hidden from adjacent '+kind+' but not after stepping down',()=>{
 const {level,engine,start}=fixture('bobcat');level.tiles[7][7]='rock';level.prey=[{id:'p',kind,x:8,y:7,...(kind==='rabbit'?{boundRest:false}:{})}];const s=start();
 expect(engine.preySeesPlayer(s,s.prey![0])).toBe(false);expect(engine.planPrey(s)[0].seesPlayer).toBe(false);
 const down=structuredClone(s);down.mouse={x:8,y:6};expect(engine.preySeesPlayer(down,down.prey![0])).toBe(true);
});
for(const kind of ['snake','lizard']as const)it('rock concealment is not generalized to '+kind,()=>{
 const {level,engine,start}=fixture('bobcat');level.tiles[7][7]='rock';level.prey=[{id:'p',kind,x:8,y:7}];const s=start();expect(engine.preySeesPlayer(s,s.prey![0])).toBe(true);
});
it('Bobcat cannot eat climbed squirrels and they can descend once it is concealed on rock',()=>{
 const {level,engine,start}=fixture('bobcat');level.tiles[7][7]='rock';level.tiles[7][8]='tree';level.prey=[{id:'s',kind:'squirrel',x:8,y:7,climbed:true}];const s=start();
 expect(engine.canMove(s,1,0)).toBe(false);const down=engine.act(s,{type:'wait'}).state;expect(down.prey![0].climbed).toBe(false);
 expect(engine.act(down,{type:'move',dx:1,dy:0}).state.tally.squirrel).toBe(1);
});
it('rock refuge is immediate, Wolves still see Bobcat but resume patrol without camping or stored rock pursuit',()=>{
 const {level,engine,start}=fixture('bobcat');level.tiles[6][7]='rock';level.snakes=[{id:'w',kind:'wolf',start:{x:6,y:7},patrol:[{x:6,y:7},{x:2,y:2}]}];
 const s=start();s.snakes[0].lastSeen={...s.mouse};expect(engine.planSnakes(s)[0].to).toEqual(s.mouse);
 let safe=engine.act(s,{type:'move',dx:0,dy:-1}).state;expect(safe.status).toBe('playing');expect(safe.snakes[0]).toMatchObject(s.mouse);expect(safe.snakes[0].lastSeen).toBeNull();expect(engine.planSnakes(safe)[0].seesMouse).toBe(true);
 expect(engine.planSnakes(safe)[0].target).toEqual({x:2,y:2});
 for(let i=0;i<7;i++)safe=engine.act(safe,{type:'wait'}).state;expect(safe.status).toBe('playing');expect(safe.snakes[0].lastSeen).toBeNull();expect(Math.abs(safe.snakes[0].x-7)+Math.abs(safe.snakes[0].y-6)).toBeGreaterThan(2);
});
it('descending from rock gives no global capture grace; only unseen predators stop safely',()=>{
 const {level,engine,start}=fixture('bobcat');level.tiles[7][7]='rock';level.snakes=[{id:'w',kind:'wolf',start:{x:8,y:7},patrol:[{x:8,y:7},{x:8,y:8}]}];
 const s=start();expect(engine.act(s,{type:'move',dx:1,dy:0}).state.status).toBe('caught');
 level.tiles[7][7]='ground';level.tiles[7][8]='tree';level.snakes[0].start={x:9,y:7};const hidden=start();hidden.snakes[0].lastSeen={x:8,y:7};hidden.snakes[0].searchTurns=4;
 expect(engine.visibleTiles(hidden).has('9,7')).toBe(false);const safe=engine.act(hidden,{type:'move',dx:1,dy:0}).state;expect(safe.status).toBe('playing');expect(safe.snakes[0].x).toBe(9);
});
for(const species of ['deer','bobcat'] as const)it(species+' mixed actions retain valid saves, occupancy and per-species state',()=>{
 let s=newGame(species,prepareTrip({species,difficulty:10,baseSeed:734111,exclude:[]})),random=91;
 for(let i=0;i<120&&s.status!=='won';i++){
  random=(Math.imul(random,1664525)+1013904223)>>>0;
  const actions:Action[]=[{type:'wait'},{type:'move',dx:1,dy:0},{type:'move',dx:0,dy:1},{type:'move',dx:-1,dy:0},{type:'move',dx:0,dy:-1},{type:'vault',dx:2,dy:0},{type:'vault',dx:0,dy:-2}];
  s=act(s,s.status==='caught'?{type:'retry'}:s.status==='between'?{type:'continue'}:actions[random%actions.length]).state;expect(decodeSave(JSON.stringify(s))).toEqual(s);
  expect(new Set([...s.snakes,...s.prey??[],...s.beetles].map(key)).size).toBe(s.snakes.length+(s.prey?.length??0)+s.beetles.length);
 }
},30000);
it('Deer cooldown and Bobcat rock saves validate strictly, including invalid old versions and boundary positions',()=>{
 const deer=newGame('deer',{version:10,difficulty:1,seeds});
 for(const vaultRest of [undefined,-1,4,1,NaN])expect(decodeSave(JSON.stringify({...deer,vaultRest}))).toBeNull();
 expect(decodeSave(JSON.stringify({...deer,trip:{...deer.trip,version:9}}))).toBeNull();
 const cat=newGame('bobcat',{version:10,difficulty:1,seeds}),l=levelOf(cat);
 expect(decodeSave(JSON.stringify({...cat,vaultRest:0}))).toBeNull();
 const rock=l.tiles.flatMap((row,y)=>row.flatMap((t,x)=>t==='rock'&&x>0&&y>0&&x<l.width-1&&y<l.height-1?[{x,y}]:[]))[0];expect(rock).toBeDefined();
 cat.mouse=rock;cat.seen=[...new Set([...cat.seen,...visibleTiles(cat)])].sort();expect(decodeSave(JSON.stringify(cat))).toEqual(cat);
 cat.mouse={x:0,y:2};expect(decodeSave(JSON.stringify(cat))).toBeNull();
});
