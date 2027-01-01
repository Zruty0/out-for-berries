import { generateEncounterTrip } from '../../src/game/encounter-generator';
import { expect,it } from 'vitest';
import { createEngine,newGame,act,levelOf,visibleTiles,key,FOOD_KINDS } from '../../src/game/engine';
import { generateWildlifeTrip } from '../../src/game/wildlife-generator';
import { generateForageTrip } from '../../src/game/rabbit-forage';
import { generatedLevels } from '../../src/game/generated';
import { prepareTrip } from '../../src/game/prepare-trip';
import { decodeSave } from '../../src/game/storage';
import { maximumScore,rawCollected,completionStar } from '../../src/game/awards';
import { directScoreCeiling } from '../../src/game/scoring';
import { certifyTrip } from '../../src/calibration/direct-viability';
import { falconCaptures } from '../../src/game/falcon';
import { queuePreyReturn } from '../../src/game/prey-return';
import { soundForAction } from '../../src/sounds';
import type { Level,Species,PredatorKind,Action } from '../../src/game/types';
const species=['mouse','snake','squirrel','fox','owl','rabbit']as const,seeds=[734111,734222,734333];
const pools={mouse:['snake','raccoon','fox','owl'],snake:['raccoon','fox','owl'],squirrel:['fox','owl','falcon'],rabbit:['fox','owl','falcon'],fox:['wolf'],owl:['falcon']};
// Repeated maximum-size generation/save comparisons test correctness, not latency.
for(const animal of species)it(animal+' v8 preserves v7 terrain, inventory totals, points and saved maps',()=>{
  for(const difficulty of [1,10,98]){
    const old=generateForageTrip(animal,difficulty,seeds),frozen=JSON.stringify(old),now=generateWildlifeTrip(animal,difficulty,seeds);
    expect(generatedLevels(animal,{version:7,difficulty,seeds})).toEqual(old.map(m=>m.level));
    expect(generatedLevels(animal,{version:8,difficulty,seeds})).toEqual(now.map(m=>m.level));
    for(let i=0;i<3;i++){
      const a=old[i],b=now[i];expect(b.foodValue).toBe(a.foodValue);expect(b.profile).toEqual(a.profile);expect(b.escapeRoute).toEqual(a.escapeRoute);
      expect({...b.level,id:a.level.id,snakes:a.level.snakes,prey:a.level.prey}).toEqual(a.level);
      expect(b.level.snakes.map(p=>({...p,kind:undefined}))).toEqual(a.level.snakes.map(p=>({...p,kind:undefined})));
      expect(b.level.snakes.map(p=>p.kind)).toEqual(b.level.snakes.map((_,n)=>pools[animal][n%pools[animal].length]));
      if(animal==='fox'||animal==='owl'){
        expect(b.level.prey!.map(p=>({id:p.id,x:p.x,y:p.y}))).toEqual(a.level.prey!.map(p=>({id:p.id,x:p.x,y:p.y})));
        expect(b.level.prey!.some(p=>p.kind==='rabbit'&&p.boundRest===false)).toBe(true);expect(b.level.prey!.some(p=>p.kind==='lizard')).toBe(true);expect(b.level.prey!.some(p=>p.kind==='snake')).toBe(true);
      }else expect(b.level.prey).toEqual(a.level.prey);
    }
    expect(JSON.stringify(generateForageTrip(animal,difficulty,seeds))).toBe(frozen);
    const legacy=newGame(animal,{version:7,difficulty,seeds});expect(decodeSave(JSON.stringify(legacy))).toEqual(legacy);
  }
},30000);
// Full three-map replay decodes every turn; maximum maps need a bounded CI correctness budget,
// not a desktop-speed latency assertion. Keep all seeds, actions, save checks and ceilings.
for(const animal of species)for(const difficulty of [1,10,98])it(animal+' current wildlife certified journey, replay/save/ceiling through '+(difficulty+2),()=>{
  const trip=prepareTrip({species:animal,difficulty,baseSeed:734111,exclude:[]}),maps=generateEncounterTrip(animal,difficulty,trip.seeds),proof=certifyTrip(maps,trip);
  expect(trip.version).toBe(18);expect(proof.status).toBe('survived');let s=newGame(animal,trip);expect(maximumScore(s)).toBeCloseTo(directScoreCeiling(animal,difficulty),7);
  for(const a of proof.actions){const next=act(s,a);expect(next.accepted).toBe(true);s=next.state;expect(decodeSave(JSON.stringify(s))).toEqual(s);}
  expect(s.status).toBe('won');expect(rawCollected(s)).toBe(s.completed.reduce((n,r)=>n+r.score,0));expect(completionStar(s)).not.toBeNull();
},difficulty===98?60000:30000);
function fixture(animal:Species){
  const level:Level={id:'wildlife-v8-test',name:'Wildlife',subtitle:'',intro:'',width:16,height:16,start:{x:8,y:8},exits:[{x:1,y:0}],food:[],beetles:[],prey:[],snakes:[],tiles:Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>!x||!y||x===15||y===15?'rock':'ground'))};level.tiles[0][1]='exit';
  const engine=createEngine({mouse:[level],snake:[level],squirrel:[level],rabbit:[level],fox:[level],owl:[level]});
  const predator=(kind:PredatorKind,x:number,y:number)=>level.snakes.push({id:kind,kind,start:{x,y},patrol:[{x,y},{x:13,y:1}]});
  return {level,engine,predator,start:()=>engine.newGame(animal)};
}
for(const animal of ['mouse','snake']as const)it(animal+' mixed predator cadence is species-specific and respects hidden players',()=>{
  const {level,engine,predator,start}=fixture(animal);for(const [i,kind]of ['snake','raccoon','fox','owl'].entries())predator(kind as PredatorKind,i*2+1,2);
  let s=start();s.turn=3;
  const plans=engine.planSnakes(s);expect(plans.map(p=>p.kind)).toEqual(['snake','raccoon','fox','owl']);expect(plans.map(p=>p.resting)).toEqual([true,true,false,true]);
  expect(plans[2].to).not.toBeNull();
  level.tiles[8][8]='grass';s=start();s.hidden=true;
  for(const [i,p]of s.snakes.entries()){p.x=7+i%2;p.y=6+Math.floor(i/2);p.lastSeen=null;}
  expect(engine.planSnakes(s).every(p=>!p.seesMouse)).toBe(true);
  s.snakes.forEach(p=>p.lastSeen={...s.mouse});expect(engine.planSnakes(s).every(p=>p.seesMouse)).toBe(true);
});
it('Mouse raccoons sniff every fourth turn; other predators do not gain sniffing',()=>{
  const {level,engine,predator,start}=fixture('mouse');level.tiles[8][8]='grass';predator('raccoon',7,8);
  const s=start();s.hidden=true;s.turn=3;const next=engine.act(s,{type:'wait'}).state;
  expect(next.status).toBe('playing');expect(next.snakes[0]).toMatchObject({x:7,y:8,lastSeen:s.mouse,alert:true});expect(next.message).toContain('sniffs');
});
for(const kind of ['raccoon','fox','owl']as const)it('new Mouse '+kind+' cannot capture before being visible',()=>{
  const {level,engine,predator,start}=fixture('mouse');predator(kind,7,7);level.tiles[8][7]='rock';level.tiles[7][8]='ground'; // A rock/open corner stays occluded; tree/open is now intentionally visible.
 level.snakes[0].patrol[1]={...level.start};
  const s=start();expect(engine.visibleTiles(s).has('7,7')).toBe(false);const to=engine.planSnakes(s)[0].to!;expect(to).not.toBeNull();
  const moved=engine.act(s,{type:'move',dx:to.x-s.mouse.x,dy:to.y-s.mouse.y});expect(moved.accepted).toBe(true);expect(moved.state.status).toBe('playing');expect(moved.state.snakes[0]).toMatchObject({x:7,y:7});
  expect(engine.act(moved.state,{type:'wait'}).state.status).toBe('caught');
});
for(const animal of ['squirrel','rabbit']as const)it(animal+' falcon plans flight rather than fox pursuit',()=>{
  const {engine,predator,start}=fixture(animal);predator('falcon',5,8);const s=start();Object.assign(s.snakes[0],{heading:{x:1,y:0},flightSteps:1});
  const plan=engine.planSnakes(s)[0];expect(plan.path).toEqual([{x:6,y:8},{x:7,y:8}]);expect(plan.arc).toContainEqual(s.mouse);
  const next=engine.act(s,{type:'wait'}).state;expect(next.status).toBe('caught');if(animal==='squirrel')expect(next.climbed).toBe(false);
});
it('climbing cancels a committed falcon arc, while an owl can still catch the squirrel',()=>{
  const {level,engine,predator,start}=fixture('squirrel');level.tiles[8][8]='tree';predator('falcon',5,8);let s=start();Object.assign(s.snakes[0],{heading:{x:1,y:0},flightSteps:1});
  expect(engine.planSnakes(s)[0].arc).toContainEqual(s.mouse);s=engine.act(s,{type:'climb'}).state;
  expect(s).toMatchObject({status:'playing',climbed:true});expect(engine.planSnakes(s)[0].seesMouse).toBe(false);
  for(let i=0;i<10;i++){s=engine.act(s,{type:'wait'}).state;expect(s.status).toBe('playing');}
  level.snakes=[];predator('owl',7,8);s=start();expect(engine.act(s,{type:'climb'}).state.status).toBe('caught');
});
it('falcon transit, landing and arc exclude climbed player/NPC squirrels, not grounded squirrels or rabbits',()=>{
  const {level}=fixture('squirrel');level.tiles[8][8]='tree';const target={id:'s',species:'squirrel' as const,x:8,y:8,climbed:true};
  for(const path of [[{x:7,y:8}],[{x:8,y:8}],[{x:8,y:8},{x:9,y:8}]]){
    expect(falconCaptures(level,path,{x:1,y:0},[target])).toEqual([]);
    expect(falconCaptures(level,path,{x:1,y:0},[{...target,climbed:false}])).toEqual(['s']);
    expect(falconCaptures(level,path,{x:1,y:0},[{...target,species:'rabbit'}])).toEqual(['s']);
  }
});
for(const animal of ['fox','owl']as const)it(animal+' rabbit prey Bounds straight, recovers, never jumps blockers or retargets mid-turn',()=>{
  const {level,engine,start}=fixture(animal);level.start={x:4,y:8};level.prey=[{id:'r',kind:'rabbit',x:6,y:8,boundRest:false}];
  let s=start(),plan=engine.planPrey(s)[0];expect(plan.path).toHaveLength(2);expect(plan.boundRest).toBe(true);
  expect(plan.path![0].y===plan.path![1].y||plan.path![0].x===plan.path![1].x).toBe(true);
  const p=plan.to!;s=engine.act(s,{type:'wait'}).state;expect(s.prey![0]).toMatchObject({...p,boundRest:true});
  s.mouse={x:p.x-1,y:p.y};plan=engine.planPrey(s)[0];expect(plan.path!.length).toBeLessThanOrEqual(1);s=engine.act(s,{type:'wait'}).state;expect(s.prey![0].boundRest).toBe(false);
  for(const tile of ['rock','tree','exit']as const){level.tiles[8][7]=tile;s=start();const path=engine.planPrey(s)[0].path!;expect(path.some(q=>q.x===8&&q.y===8)).toBe(false);}
  level.tiles[8][7]='ground';s=start();plan=engine.planPrey(s)[0];const first=plan.path![0];s.mouse={x:first.x,y:first.y-1};const committed=engine.planPrey(s)[0];
  const next=engine.act(s,{type:'move',dx:0,dy:1}).state;expect(next.prey![0]).not.toMatchObject(next.mouse);
  expect(next.prey![0]).toMatchObject(committed.path!.some(q=>q.x===first.x&&q.y===first.y)?{x:s.prey![0].x,y:s.prey![0].y}:committed.to??s.prey![0]);
});
it('Fox NPC snakes hunt mice silently and return the same inventory after the delay',()=>{
  const {level,engine,start}=fixture('fox');level.start={x:12,y:12};level.prey=[{id:'s',kind:'snake',x:3,y:3},{id:'m',kind:'mouse',x:4,y:3}];
  const s=start(),next=engine.act(s,{type:'wait'}).state;expect(next.prey!.map(p=>p.id)).toEqual(['s']);expect(next.preyReturns).toEqual([{id:'m',kind:'mouse',readyTurn:4}]);expect(next.levelScore).toBe(0);expect(soundForAction(s,next,{type:'wait'})).toBeNull();
  let after=next;for(let i=0;i<3;i++)after=engine.act(after,{type:'wait'}).state;expect(after.prey!.some(p=>p.id==='m')).toBe(true);
});
for(const animal of ['fox','owl']as const)it(animal+' rabbit pickups, save flags, returns and receipts conserve exact points',()=>{
  const s=newGame(animal,{version:8,difficulty:1,seeds}),level=levelOf(s),rabbit=s.prey!.find(p=>p.kind==='rabbit')!;
  const raw=JSON.stringify(s);expect(decodeSave(raw)).toEqual(s);
  for(const bad of [undefined,1,'false']){const copy=structuredClone(s);copy.prey!.find(p=>p.id===rabbit.id)!.boundRest=bad as unknown as boolean;expect(decodeSave(JSON.stringify(copy))).toBeNull();}
  expect(queuePreyReturn(s,rabbit.id)).toBe(true);expect(decodeSave(JSON.stringify(s))).toEqual(s);
  const full=newGame(animal,{version:8,difficulty:1,seeds});full.turn=1;full.mouse={...level.exits[0]};full.status='between';full.food=[];full.prey=[];
  for(const kind of FOOD_KINDS)full.tally[kind]=level.food.filter(p=>p.kind===kind).length+level.prey!.filter(p=>p.kind===kind).length;
  full.levelScore=generateWildlifeTrip(animal,1,seeds)[0].foodValue;full.completed=[{levelId:level.id,score:full.levelScore,food:{...full.tally},turns:1}];full.seen=[...new Set([...full.seen,...visibleTiles(full)])].sort();
  expect(decodeSave(JSON.stringify(full))).toEqual(full);expect(rawCollected(full)).toBe(full.levelScore);
});
for(const animal of ['fox','owl']as const)it(animal+' collects rabbit for 45 points before prey movement',()=>{
  const {level,engine,start}=fixture(animal);level.start={x:4,y:8};level.prey=[{id:'r',kind:'rabbit',x:animal==='fox'?5:6,y:8,boundRest:false}];
  if(animal==='owl')level.tiles[8][5]='rock';
  const s=start(),action:Action=animal==='fox'?{type:'move',dx:1,dy:0}:{type:'swoop',dx:2,dy:0},next=engine.act(s,action);
  expect(next.accepted).toBe(true);expect(next.state.levelScore).toBe(45);expect(next.state.tally.rabbit).toBe(1);expect(next.state.prey).toEqual([]);
});
it('retired Listen and Distract do not expose a concealed ambushing snake',()=>{
  const {level,engine,start}=fixture('fox');level.tiles[5][8]='grass';level.prey=[{id:'s',kind:'snake',x:8,y:5,ambush:{start:1,end:6,discovered:false}}];
  const s=start();s.turn=1;const next=engine.act(s,{type:'listen'}).state;expect(next).toBe(s);expect(engine.act(s,{type:'distract',id:'s',actor:'prey'}).accepted).toBe(false);expect(next.heard).toBeUndefined();expect(next.prey![0].ambush?.discovered).toBe(false);
});
for(const animal of species)it(animal+' mixed random actions preserve occupancy and reload for 160 turns',()=>{
  let s=newGame(animal,prepareTrip({species:animal,difficulty:10,baseSeed:9271227,exclude:[]})),seed=17;
  for(let i=0;i<160&&s.status!=='won';i++){
    const actions:Action[]=[{type:'wait'},{type:'move',dx:1,dy:0},{type:'move',dx:-1,dy:0},{type:'move',dx:0,dy:1},{type:'move',dx:0,dy:-1},{type:'hide'},{type:'climb'},{type:'descend'}];seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    s=act(s,s.status==='caught'?{type:'retry'}:s.status==='between'?{type:'continue'}:actions[seed%actions.length]).state;
    expect(decodeSave(JSON.stringify(s))).toEqual(s);expect(new Set([...s.snakes,...s.beetles,...s.prey??[]].map(key)).size).toBe(s.snakes.length+s.beetles.length+(s.prey?.length??0));
  }
});
