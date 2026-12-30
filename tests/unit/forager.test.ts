import { generateEncounterTrip } from '../../src/game/encounter-generator';
import { expect,it } from 'vitest';
import { createEngine,newGame,act,levelOf,visibleTiles,key,distractTargets,canDistract,planPrey,planSnakes,FOOD_KINDS } from '../../src/game/engine';
import { generateForagerTrip,raccoonInventory } from '../../src/game/raccoon-generator';
import { generateWildlifeTrip } from '../../src/game/wildlife-generator';
import { prepareTrip } from '../../src/game/prepare-trip';
import { generatedLevels } from '../../src/game/generated';
import { certifyTrip } from '../../src/calibration/direct-viability';
import { decodeSave,recordBest,loadBest,unlockedLevel } from '../../src/game/storage';
import { maximumScore } from '../../src/game/awards';
import { directScoreCeiling } from '../../src/game/scoring';
import { soundForAction } from '../../src/sounds';
import type { Action,Level,Species } from '../../src/game/types';
const seeds=[734111,734222,734333];
function fixture(species:Species='fox'){
  const level:Level={id:'wildlife-v8-fixture',name:'Forager',subtitle:'',intro:'',width:16,height:16,start:{x:7,y:7},exits:[{x:1,y:0}],food:[],beetles:[],prey:[],snakes:[],tiles:Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>!x||!y||x===15||y===15?'rock':'ground'))};level.tiles[0][1]='exit';
  const engine=createEngine({mouse:[level],snake:[level],fox:[level],raccoon:[level],owl:[level],rabbit:[level],squirrel:[level]});
  return {level,engine,start:()=>engine.newGame(species)};
}
const head=(p:{from:{x:number;y:number};to:{x:number;y:number}|null;path?:{x:number;y:number}[]})=>{const q=p.path?.[0]??p.to;return q?{x:Math.sign(q.x-p.from.x),y:Math.sign(q.y-p.from.y)}:null;};
for(const species of ['mouse','snake','squirrel','fox','owl','rabbit']as const)it(species+' v9 retains exact v8 maps and existing saves',()=>{
  for(const difficulty of [1,13,98]){
    expect(generateForagerTrip(species,difficulty,seeds)).toEqual(generateWildlifeTrip(species,difficulty,seeds));
    const old=newGame(species,{version:8,difficulty,seeds});expect(decodeSave(JSON.stringify(old))).toEqual(old);
  }
},30000);
for(const difficulty of [1,13,98])it('Raccoon complete certified trip and inventory through '+(difficulty+2),()=>{
  const trip=prepareTrip({species:'raccoon',difficulty,baseSeed:734111,exclude:[]}),maps=generateEncounterTrip('raccoon',difficulty,trip.seeds),proof=certifyTrip(maps,trip);
  expect(trip.version).toBe(14);expect(proof.status).toBe('survived');
  for(const m of maps){
    const inventory=raccoonInventory(m.level.width,m.level.height);
    for(const kind of FOOD_KINDS)expect(m.level.food.filter(p=>p.kind===kind).length+(kind==='beetle'?m.level.beetles.length:m.level.prey!.filter(p=>p.kind===kind).length)).toBe(inventory[kind]??0);
    expect(m.level.snakes.every(p=>p.kind==='wolf')).toBe(true);
  }
  if(difficulty===1)expect(maps.map(m=>m.level.snakes.length)).toEqual([0,1,1]);
  let s=newGame('raccoon',trip);expect(maximumScore(s)).toBeCloseTo(directScoreCeiling('raccoon',difficulty),7);
  for(const action of proof.actions){const t=act(s,action);expect(t.accepted).toBe(true);s=t.state;expect(decodeSave(JSON.stringify(s))).toEqual(s);}
  expect(s.status).toBe('won');const store=new Map<string,string>(),storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);},removeItem:(k:string)=>{store.delete(k);}};
  recordBest(storage,s);expect(loadBest(storage,'raccoon',difficulty,9)).toBeGreaterThanOrEqual(0);expect(unlockedLevel(storage,'raccoon')).toBe(Math.min(98,difficulty+1));expect(unlockedLevel(storage,'fox')).toBe(1);
  expect(()=>generatedLevels('raccoon',{...trip,version:8})).toThrow('Invalid generated trip');
},difficulty===98?60000:30000); // Same bounded maximum-map correctness budget as the other full journey/save replays.
it('Grab collects every cardinal food/prey plus landing food before wildlife moves, with one crunch',()=>{
  const {level,engine,start}=fixture('raccoon');level.food=[{id:'b',kind:'berry',x:8,y:7},{id:'e',kind:'egg',x:8,y:6},{id:'diagonal',kind:'berry',x:9,y:8}];level.beetles=[{id:'bug',x:8,y:8}];level.prey=[{id:'m',kind:'mouse',x:9,y:7}];
  const s=start(),a:Action={type:'move',dx:1,dy:0},t=engine.act(s,a);expect(t.accepted).toBe(true);expect(t.state.turn).toBe(1);expect(t.state.mouse).toEqual({x:8,y:7});
  expect(t.state.levelScore).toBe(75);expect(t.state.tally).toMatchObject({berry:1,egg:1,beetle:1,mouse:1});expect(t.state.food.map(p=>p.id)).toEqual(['diagonal']);expect(t.state.prey).toEqual([]);expect(t.state.beetles).toEqual([]);expect(soundForAction(s,t.state,a)).toBe('crunch');
});
it('Grab never reaches diagonally, through blocked terrain, onto predators, or from waiting/invalid inputs',()=>{
  const {level,engine,start}=fixture('raccoon');level.food=[{id:'e',kind:'egg',x:8,y:6},{id:'guarded',kind:'berry',x:9,y:7}];level.tiles[6][8]='rock';level.snakes=[{id:'w',kind:'wolf',start:{x:9,y:7},patrol:[{x:9,y:7}]}];
  const s=start();expect(engine.act(s,{type:'wait'}).state.levelScore).toBe(0);
  for(const a of [{type:'hide'},{type:'climb'},{type:'listen'},{type:'move',dx:1,dy:1}]as Action[])expect(engine.act(s,a)).toEqual({state:s,accepted:false});
  const next=engine.act(s,{type:'move',dx:1,dy:0}).state;expect(next.levelScore).toBe(0);expect(next.food).toEqual(s.food);
});
it('Grab preserves climbed prey refuge and catches exposed snakes without changing the player position',()=>{
  const {level,engine,start}=fixture('raccoon');level.tiles[6][8]='tree';level.prey=[{id:'s',kind:'squirrel',x:8,y:6,climbed:true},{id:'snake',kind:'snake',x:9,y:7}];
  const next=engine.act(start(),{type:'move',dx:1,dy:0}).state;expect(next.prey!.map(p=>p.id)).toEqual(['s']);expect(next.tally.snake).toBe(1);expect(next.mouse).toEqual({x:8,y:7});
});
it('Distract commits a different direction without advancing any world state; T+1 cooldown, T+2 ready',()=>{
  const {level,engine,start}=fixture();level.prey=[{id:'m',kind:'mouse',x:9,y:7},{id:'r',kind:'rabbit',x:7,y:10,boundRest:false}];const s=start(),before=engine.planPrey(s);
  const a:Action={type:'distract',id:'m',actor:'prey'},t=engine.act(s,a);expect(t.accepted).toBe(true);const next=t.state,plans=engine.planPrey(next);
  expect(next.turn).toBe(s.turn);expect(next.prey).toEqual(s.prey);expect(next.seen).toEqual(s.seen);expect(next.mouse).toEqual(s.mouse);expect(next.levelScore).toBe(s.levelScore);expect(soundForAction(s,next,a)).toBeNull();
  expect(head(plans[0])).not.toEqual(head(before[0]));expect(plans[0].seesPlayer).toBe(false);expect(plans[1]).toEqual(before[1]);
  expect(engine.act(next,a).accepted).toBe(false);expect(engine.act(next,{type:'move',dx:0,dy:0})).toEqual({state:next,accepted:false});
  const moved=engine.act(next,{type:'move',dx:1,dy:0}).state;expect(moved.prey![0]).toMatchObject(plans[0].to!);expect(moved.distracted).toBeUndefined();expect(engine.canDistract(moved)).toBe(false);
  const ready=engine.act(moved,{type:'wait'}).state;expect(engine.canDistract(ready)).toBe(true);
});
it('any visible predator can be distracted, but direct collisions remain lethal',()=>{
  const {level,engine,start}=fixture();level.snakes=[{id:'w',kind:'wolf',start:{x:6,y:7},patrol:[{x:6,y:7},{x:12,y:7}]}];const s=start();s.snakes[0].lastSeen={...s.mouse};
  const original=engine.planSnakes(s)[0];expect(original.to).toEqual(s.mouse);
  const d=engine.act(s,{type:'distract',id:'w',actor:'predator'}).state,plan=engine.planSnakes(d)[0];expect(plan.seesMouse).toBe(false);expect(head(plan)).not.toEqual(head(original));
  expect(engine.act(d,{type:'wait'}).state.status).toBe('playing');expect(engine.act(d,{type:'move',dx:-1,dy:0}).state.status).toBe('caught');
});
it('Distract cannot target remembered/out-of-sight or concealed animals, and rejects non-Fox use',()=>{
  const {level,engine,start}=fixture();level.tiles[7][9]='grass';level.prey=[{id:'s',kind:'snake',x:9,y:7,ambush:{start:1,end:5,discovered:false}},{id:'far',kind:'mouse',x:12,y:7}];const s=start();s.turn=1;
  for(const id of ['s','far','missing'])expect(engine.act(s,{type:'distract',id,actor:'prey'})).toEqual({state:s,accepted:false});
  expect(engine.distractTargets(s)).toEqual([]);const raccoon=engine.newGame('raccoon');expect(engine.act(raccoon,{type:'distract',id:'s',actor:'prey'}).accepted).toBe(false);
});
it('visible climbed squirrels are targetable and can descend after ignoring Fox, but cannot be eaten immediately',()=>{
  const {level,engine,start}=fixture();level.tiles[7][8]='tree';level.prey=[{id:'s',kind:'squirrel',x:8,y:7,climbed:true}];const s=start(),d=engine.act(s,{type:'distract',id:'s',actor:'prey'}).state;
  expect(engine.planPrey(d)[0].climbed).toBe(false);expect(engine.act(d,{type:'move',dx:1,dy:0}).accepted).toBe(false);
  const down=engine.act(d,{type:'wait'}).state;expect(down.prey![0].climbed).toBe(false);expect(engine.act(down,{type:'move',dx:1,dy:0}).state.tally.squirrel).toBe(1);
});
it('forced direction, cadence rests and ambush holds stay legal; no free movement or timer expiry',()=>{
  const {level,engine,start}=fixture();level.prey=[{id:'m',kind:'mouse',x:8,y:7}];level.tiles[6][8]='rock';level.tiles[8][8]='rock';
  const s=start(),before=engine.planPrey(s)[0],d=engine.act(s,{type:'distract',id:'m',actor:'prey'}).state;expect(head(engine.planPrey(d)[0])).toEqual(head(before));
  level.prey=[{id:'l',kind:'lizard',x:8,y:7}];const l=start();l.turn=2;const rest=engine.act(l,{type:'distract',id:'l',actor:'prey'}).state;expect(engine.planPrey(rest)[0].to).toBeNull();expect(rest.turn).toBe(2);
  level.tiles[7][8]='grass';level.prey=[{id:'s',kind:'snake',x:8,y:7,ambush:{start:1,end:5,discovered:true}}];const a=start();a.turn=1;const hold=engine.act(a,{type:'distract',id:'s',actor:'prey'}).state;expect(hold.prey![0].ambush).toEqual(a.prey![0].ambush);
});
it('visible beetles can be redirected and Falcon replan respects mandatory flight/heading rules',()=>{
  const {level,engine,start}=fixture();level.beetles=[{id:'b',x:9,y:7}];const s=start(),before=engine.planPrey(s)[0],d=engine.act(s,{type:'distract',id:'b',actor:'beetle'}).state;
  expect(head(engine.planPrey(d)[0])).not.toEqual(head(before));
  level.beetles=[];level.snakes=[{id:'f',kind:'falcon',start:{x:5,y:7},patrol:[{x:5,y:7},{x:12,y:7}]}];const f=start();f.snakes[0].heading={x:1,y:0};f.snakes[0].flightSteps=2;
  const old=engine.planSnakes(f)[0],next=engine.act(f,{type:'distract',id:'f',actor:'predator'}).state,p=engine.planSnakes(next)[0];expect(p.seesMouse).toBe(false);expect(p.path!.length).toBeGreaterThan(0);expect(p.braking).toBe(false);expect(head(p)).not.toEqual(head(old));
});
it('pending plan and cooldown survive saved old/current Fox trips; malformed overrides are rejected',()=>{
  for(const version of [3,8,9]as const){
    const s=newGame('fox',{version,difficulty:1,seeds}),p=s.prey!.find(p=>p.kind==='mouse')!,level=levelOf(s);
    const at=[{x:p.x-1,y:p.y},{x:p.x+1,y:p.y},{x:p.x,y:p.y-1},{x:p.x,y:p.y+1}].find(q=>['ground','grass','tree'].includes(level.tiles[q.y]?.[q.x])&&![...s.snakes,...s.prey!].some(a=>key(a)===key(q)))!;expect(at).toBeDefined();s.mouse=at;s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();
    const d=act(s,{type:'distract',id:p.id,actor:'prey'}).state;expect(d.distracted).toBeDefined();const loaded=decodeSave(JSON.stringify(d))!;expect(loaded).toEqual(d);expect(planPrey(loaded)).toEqual(planPrey(d));expect(planSnakes(loaded)).toEqual(planSnakes(d));
    for(const bad of [{...d,distractReadyTurn:d.turn+3},{...d,distracted:{id:'missing',actor:'prey'}},{...d,distracted:undefined}])expect(decodeSave(JSON.stringify(bad))).toBeNull();
    const next=act(d,{type:'wait'}).state;expect(decodeSave(JSON.stringify(next))).toEqual(next);
  }
});
it('Distract ignores Fox, not a nearby exposed Snake threat',()=>{
  const {level,engine,start}=fixture();level.prey=[{id:'m',kind:'mouse',x:9,y:7},{id:'s',kind:'snake',x:9,y:9}];level.tiles[7][10]='rock';
  const s=start();s.turn=1;expect(engine.planPrey(s).find(p=>p.id==='m')!.to).toEqual({x:9,y:6});
  const d=engine.act(s,{type:'distract',id:'m',actor:'prey'}).state;
  expect(engine.planPrey(d).find(p=>p.id==='m')!.to).toEqual({x:8,y:7});
});
it('distracting a boxed mouse does not cancel another Snake\'s committed meal',()=>{
  const {level,engine,start}=fixture();level.prey=[{id:'m',kind:'mouse',x:8,y:7},{id:'s',kind:'snake',x:9,y:7}];level.beetles=[{id:'north',x:8,y:6},{id:'south',x:8,y:8}];
  const s=start(),before=engine.planPrey(s).find(p=>p.id==='s'&&p.kind==='snake')!;expect(before.ambush?.victimId).toBe('m');
  const d=engine.act(s,{type:'distract',id:'m',actor:'prey'}).state;expect(d.distracted).toBeDefined();
  expect(engine.planPrey(d).find(p=>p.kind==='snake')).toEqual(before);
  const next=engine.act(d,{type:'wait'}).state;expect(next.prey!.some(p=>p.id==='m')).toBe(false);expect(next.preyReturns!.map(p=>p.id)).toContain('m');expect(next.levelScore).toBe(0);
});
it('distracting stationary prey gives no immunity to a committed Falcon capture',()=>{
  const {level,engine,start}=fixture();level.start={x:8,y:5};level.tiles[7][7]='rock';level.prey=[{id:'m',kind:'mouse',x:8,y:7}];level.beetles=[{id:'n',x:8,y:6},{id:'s',x:8,y:8}];level.snakes=[{id:'f',kind:'falcon',start:{x:9,y:7},patrol:[{x:9,y:7},{x:4,y:7}]}];
  const s=start();s.snakes[0].heading={x:-1,y:0};s.snakes[0].flightSteps=2;const before=engine.planSnakes(s)[0];expect(before.path).toContainEqual({x:8,y:7});
  const d=engine.act(s,{type:'distract',id:'m',actor:'prey'}).state;expect(d.distracted).toBeDefined();expect(engine.planSnakes(d)[0]).toEqual(before);
  const next=engine.act(d,{type:'wait'}).state;expect(next.status).toBe('playing');expect(next.prey).toEqual([]);expect(next.preyReturns!.map(p=>p.id)).toContain('m');expect(next.levelScore).toBe(0);
});
for(const species of ['fox','raccoon']as const)it(species+' mixed actions retain occupancy, inventory and reload state',()=>{
  let s=newGame(species,prepareTrip({species,difficulty:10,baseSeed:734111,exclude:[]})),random=17;
  for(let i=0;i<160&&s.status!=='won';i++){
    const targets=distractTargets(s);if(canDistract(s)&&targets.length){const p=targets[i%targets.length];s=act(s,{type:'distract',id:p.id,actor:p.actor}).state;expect(decodeSave(JSON.stringify(s))).toEqual(s);}
    const actions:Action[]=[{type:'wait'},{type:'move',dx:1,dy:0},{type:'move',dx:0,dy:1},{type:'move',dx:-1,dy:0},{type:'move',dx:0,dy:-1}];random=(Math.imul(random,1664525)+1013904223)>>>0;
    s=act(s,s.status==='caught'?{type:'retry'}:s.status==='between'?{type:'continue'}:actions[random%actions.length]).state;
    expect(decodeSave(JSON.stringify(s))).toEqual(s);expect(new Set([...s.snakes,...s.beetles,...s.prey??[]].map(key)).size).toBe(s.snakes.length+s.beetles.length+(s.prey?.length??0));
  }
},30000);
