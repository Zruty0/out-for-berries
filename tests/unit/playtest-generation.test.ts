import { expect,it } from 'vitest';
import { generatePlaytestTrip,HEDGEHOG_PREDATORS } from '../../src/game/playtest-generator';
import { generateApexTrip } from '../../src/game/apex-generator';
import { newGame,act,createEngine,levelOf } from '../../src/game/engine';
import { generatedLevels } from '../../src/game/generated';
import { NPC_DIETS,predatorEats } from '../../src/game/encounter-rules';
import { decodeSave } from '../../src/game/storage';
import type { Species } from '../../src/game/types';
const seeds=[835111,835222,835333];
it('v14 Hedgehog draws Wolf60/Fox20/Badger20 from d2 without changing counts, terrain, food or positions',()=>{
 expect(HEDGEHOG_PREDATORS).toEqual([['wolf',60],['fox',20],['badger',20]]);const kinds=new Set<string>();
 for(let seed=1;seed<=40;seed++){
  let old:ReturnType<typeof generateApexTrip>;
  try{old=generateApexTrip('hedgehog',1,[seed,seed+40,seed+80]);}catch(error){expect(()=>generatePlaytestTrip('hedgehog',1,[seed,seed+40,seed+80])).toThrow((error as Error).message);continue;}
  const maps=generatePlaytestTrip('hedgehog',1,[seed,seed+40,seed+80]);
  for(const [i,m] of maps.entries()){
   expect({...m.level,id:old[i].level.id,intro:old[i].level.intro,snakes:old[i].level.snakes}).toEqual(old[i].level);
   expect(m.level.snakes.map(p=>({...p,kind:undefined}))).toEqual(old[i].level.snakes.map(p=>({...p,kind:undefined})));
   expect(m.level.snakes.length===0).toBe(i===0);if(i===1)for(const p of m.level.snakes)kinds.add(p.kind!);
  }
 }expect(kinds).toEqual(new Set(['wolf','fox','badger']));
 expect(predatorEats('wolf','hedgehog')).toBe(true);expect(NPC_DIETS.wolf).toEqual(['rabbit','deer','moose']);
});
it('v12/v13 Hedgehog generation remains frozen, with valid old and new pending Curl saves',()=>{
 for(const version of [12,13,14]as const){const s=newGame('hedgehog',{version,difficulty:2,seeds});expect(decodeSave(JSON.stringify(s))).toEqual(s);
 const n=act(s,{type:'curl'}).state;expect(decodeSave(JSON.stringify(n))).toEqual(n);
 const old=structuredClone(n);old.curlUntil=3;old.curlReadyTurn=4;expect(decodeSave(JSON.stringify(old))).toEqual(old);
 if(version<14)expect(levelOf(s).snakes.every(p=>p.kind==='fox'||p.kind==='badger')).toBe(true);
 }
 expect(generatedLevels('hedgehog',{version:13,difficulty:2,seeds})).toEqual(generateApexTrip('hedgehog',2,seeds).map(m=>m.level));
});
for(const species of ['mouse','snake','squirrel','fox','owl','rabbit','raccoon','bobcat','badger','wolf','bear']as Species[])it(species+' v14 delegates exact v13 map generation',()=>{
 expect(generatePlaytestTrip(species,8,seeds)).toEqual(generateApexTrip(species,8,seeds));
});
it('NPC Wolf hunts exposed Hedgehog, drops curled quarry and never broadens playable Wolf diet',()=>{
 const level=structuredClone(generateApexTrip('badger',1,seeds)[0].level);level.id='wildlife-v8-quarry';level.start={x:1,y:1};
 const free=level.tiles.flatMap((row,y)=>row.map((t,x)=>({t,x,y}))).filter(p=>p.t==='ground'&&p.x>2&&p.y>2);
 const p=free.find(p=>level.tiles[p.y][p.x+1]==='ground')!;
 level.prey=[{id:'h',kind:'hedgehog',x:p.x+1,y:p.y}];level.food=[];level.beetles=[];level.competitors=[];level.snakes=[{id:'w',kind:'wolf',start:p,patrol:[p,{x:1,y:1}]}];
 const e=createEngine({mouse:[level],snake:[level],badger:[level]});let s=e.newGame('badger');s.mouse={x:1,y:1};
 expect(e.planSnakes(s)[0].quarry).toEqual({id:'h',actor:'prey'});
 s.snakes[0].quarry={id:'h',actor:'prey'};s.snakes[0].lastSeen={x:p.x+1,y:p.y};s.prey![0].curlUntil=6;s.prey![0].curlReadyTurn=7;
 expect(e.planSnakes(s)[0].quarry).toBeUndefined();s=e.act(s,{type:'wait'}).state;
 expect(s.prey).toHaveLength(1);expect(s.snakes[0].quarry).toBeUndefined();expect(s.snakes[0].lastSeen).toBeNull();
});
