import { expect,it } from 'vitest';
import { createEngine,newGame,act,levelOf,key,FOOD_KINDS } from '../../src/game/engine';
import { generateFollowupTrip,followupInventory } from '../../src/game/followup-generator';
import { generatePlaytestTrip } from '../../src/game/playtest-generator';
import { generatedLevels } from '../../src/game/generated';
import { decodeSave } from '../../src/game/storage';
import { foodValue } from '../../src/calibration/generator';
import { directScoreCeiling } from '../../src/game/scoring';
import { queueFoodReturn,returnFood } from '../../src/game/food-return';
import type { Level } from '../../src/game/types';
const seeds=[835111,835222,835333];
function fixture(species:'wolf'|'bear'){
 const level:Level={id:'wildlife-v8-cadence',name:'Test',subtitle:'',intro:'',width:15,height:15,start:{x:7,y:7},exits:[{x:1,y:0}],food:[],prey:[],beetles:[],competitors:[],snakes:[],tiles:Array.from({length:15},(_,y)=>Array.from({length:15},(_,x)=>!x||!y||x===14||y===14?'rock':'ground'))};level.tiles[0][1]='exit';
 const engine=createEngine({mouse:[level],snake:[level],[species]:[level]});return {level,engine};
}
for(const hungry of [false,true])it(`Wolf ${hungry?'Hungry':'Sated'} cadence skips every NPC role without consuming its normal recovery/cadence`,()=>{
 const {level,engine}=fixture('wolf');level.prey=[{id:'prey',kind:'rabbit',x:3,y:3,boundRest:true}];level.beetles=[{id:'beetle',x:11,y:3}];level.competitors=[{id:'rival',kind:'bear',x:11,y:11}];level.snakes=[{id:'predator',kind:'wolf',start:{x:2,y:12},patrol:[{x:2,y:12},{x:4,y:12}]}];
 let s=engine.newGame('wolf');s.hunger!.reserve=hungry?75:360;let opportunities=0,skips=0;
 for(let n=0;n<12;n++){
  const paused=hungry?n%2===1:(n+1)%6===0,before=structuredClone(s);
  expect(engine.wolfPath(s,1,0)).toHaveLength(1);
  if(paused){expect([...engine.planPrey(s),...engine.planSnakes(s),...engine.planCompetitors(s)].every(p=>p.to===null)).toBe(true);skips++;}else opportunities++;
  expect(engine.act(s,{type:'move',dx:2,dy:0})).toEqual({accepted:false,state:s});
  s=engine.act(s,{type:'wait'}).state;expect(s.status).toBe('playing');expect(s.npcTurn).toBe(opportunities);
  if(paused){for(const k of ['prey','beetles','competitors','snakes'] as const)expect(s[k],k).toEqual(before[k]);}
 }
 expect(skips).toBe(hungry?6:2);expect(s.npcTurn).toBe(hungry?6:10);
});
for(const version of [13,14,15] as const)it(`Wolf v${version} cadence saves exactly, tolerates old missing clocks, and rejects forged clocks`,()=>{
 let s=newGame('wolf',{version,difficulty:3,seeds});
 for(let i=0;i<8;i++){expect(decodeSave(JSON.stringify(s))).toEqual(s);const loaded=decodeSave(JSON.stringify(s))!;expect(act(loaded,{type:'wait'})).toEqual(act(s,{type:'wait'}));s=act(s,{type:'wait'}).state;}
 for(const npcTurn of [-1,s.turn+1,1.5,'2'])expect(decodeSave(JSON.stringify({...s,npcTurn}))).toBeNull();
 const old=structuredClone(s);delete old.npcTurn;
 if(version===15)expect(decodeSave(JSON.stringify(old))).toBeNull();
 else{expect(decodeSave(JSON.stringify(old))).toEqual(old);s=act(old,{type:'wait'}).state;expect(decodeSave(JSON.stringify(s))).toEqual(s);}
 expect(act({...s,status:'caught'},{type:'retry'}).state.npcTurn).toBe(0);
});
for(const species of ['wolf','bear'] as const)it(`${species} v15 has only apex rivals, edible former rivals, deterministic inventories and frozen v14 maps`,()=>{
 const old=generatePlaytestTrip(species,13,seeds),maps=generateFollowupTrip(species,13,seeds);
 expect(generatedLevels(species,{version:14,difficulty:13,seeds})).toEqual(old.map(m=>m.level));expect(generatePlaytestTrip(species,13,seeds)).toEqual(old);
 expect(generateFollowupTrip(species,13,seeds)).toEqual(maps);
 for(const [i,m] of maps.entries()){
  expect(m.level.tiles).toEqual(old[i].level.tiles);expect(m.level.competitors).toHaveLength(3);
  expect(m.level.competitors!.every(p=>p.kind==='wolf'||p.kind==='bear')).toBe(true);
  const stock=[...m.level.food,...m.level.prey!];expect(stock).toHaveLength(old[i].level.food.length+old[i].level.prey!.length);
  for(const [kind,n] of Object.entries(followupInventory(species,m.level.width,m.level.height)))expect(stock.filter(p=>p.kind===kind)).toHaveLength(n!);
  expect(m.level.prey!.some(p=>p.kind===(species==='wolf'?'fox':'squirrel'))).toBe(true);
 }
 expect(maps.reduce((sum,m,i)=>sum+foodValue(m.level)*1.025**(12+i),0)).toBeCloseTo(directScoreCeiling(species,13,15),7);
});
it('fresh apex pools draw with replacement, include both rivals, and keep difficulty one peaceful',()=>{
 const kinds=new Set<string>();let duplicate=false;
 for(let n=1;n<=12;n++){const maps=generateFollowupTrip('wolf',13,[n,n+21,n+42]);for(const m of maps){const k=m.level.competitors!.map(p=>p.kind);k.forEach(v=>kinds.add(v));duplicate ||= new Set(k).size<k.length;}}
 expect(kinds).toEqual(new Set(['wolf','bear']));expect(duplicate).toBe(true);
 for(const species of ['wolf','bear'] as const){const l=generateFollowupTrip(species,1,seeds)[0].level;expect(l.competitors).toEqual([]);expect(l.snakes).toEqual([]);expect(l.prey!.length).toBeGreaterThan(0);}
});
it('Owl still captures climbed Squirrel while apex ground hunters cannot',()=>{
 const {level}=fixture('bear');level.tiles[7][8]='tree';level.prey=[{id:'squirrel',kind:'squirrel',x:8,y:7,climbed:true}];
 const e=createEngine({mouse:[level],snake:[level],owl:[level]}),s=e.newGame('owl');
 expect(e.canMove(s,1,0)).toBe(true);expect(e.act(s,{type:'move',dx:1,dy:0}).state.tally.squirrel).toBe(1);
});
it('Wolf can land on Fox; apex rivals remain blockers and never food',()=>{
 const {level,engine}=fixture('wolf');level.prey=[{id:'fox',kind:'fox',x:8,y:7}];level.competitors=[{id:'rival',kind:'bear',x:7,y:6}];
 const s=engine.newGame('wolf');expect(engine.act(s,{type:'move',dx:0,dy:-1}).accepted).toBe(false);
 const n=engine.act(s,{type:'move',dx:1,dy:0}).state;expect(n.tally.fox).toBe(1);expect(n.levelScore).toBe(45);expect(n.prey).toEqual([]);expect(n.competitors).toHaveLength(1);
});
for(const climbed of [false,true])it(`Bear only grabs/lands on a ${climbed?'sheltered':'grounded'} Squirrel when edible`,()=>{
 const {level,engine}=fixture('bear');level.tiles[7][9]='tree';level.prey=[{id:'squirrel',kind:'squirrel',x:9,y:7,climbed}];
 const s=engine.newGame('bear');expect(engine.grabPlanner(s)({x:8,y:7}).some(p=>key(p)==='9,7')).toBe(!climbed);
 const n=engine.act(s,{type:'move',dx:1,dy:0}).state;expect(n.tally.squirrel??0).toBe(climbed?0:1);expect(n.prey!.some(p=>p.id==='squirrel')).toBe(climbed);
 const landing=engine.newGame('bear');landing.mouse={x:8,y:7};expect(engine.act(landing,{type:'move',dx:1,dy:0}).accepted).toBe(!climbed);
});
for(const species of ['wolf','bear'] as const)it(`${species} new prey identity survives NPC food returns with no invented score or nutrition`,()=>{
 const s=newGame(species,{version:15,difficulty:3,seeds}),l=levelOf(s),kind=species==='wolf'?'fox':'squirrel',prey=s.prey!.find(p=>p.kind===kind)!;
 expect(queueFoodReturn(s,prey.id)).toBe(true);const reserve=s.hunger!.reserve;
 for(let i=0;i<3;i++){s.turn++;if(species==='wolf')s.npcTurn=Math.ceil(s.turn/2);s.hunger!.expense++;s.hunger!.reserve-=3;returnFood(s,l,new Set());}
 expect(s.prey!.some(p=>p.id===prey.id&&p.kind===kind)).toBe(true);expect(s.hunger!.reserve).toBe(reserve-9);expect(s.levelScore).toBe(0);expect(decodeSave(JSON.stringify(s))).toEqual(s);
 for(const k of FOOD_KINDS){const count=(x:typeof s|Level)=>x.food.filter(p=>p.kind===k).length+(k==='beetle'?x.beetles.length:x.prey!.filter(p=>p.kind===k).length);expect(count(s)+(s.foodReturns??[]).filter(p=>p.kind===k).length+(s.tally[k]??0)).toBe(count(l));}
});
