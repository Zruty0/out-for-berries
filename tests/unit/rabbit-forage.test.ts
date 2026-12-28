import { it,expect } from 'vitest';
import { createHash } from 'node:crypto';
import { generateMeadowTrip } from '../../src/game/rabbit-generator';
import { generateForageTrip } from '../../src/game/rabbit-forage';
import { foodPoints } from '../../src/game/food';
import { newGame,act,levelOf,tallyScore } from '../../src/game/engine';
import { decodeSave,loadBest,difficultyBestKey } from '../../src/game/storage';
import { certifyTrip } from '../../src/calibration/direct-viability';
import { rawCollected,maximumScore } from '../../src/game/awards';
import { directScoreCeiling } from '../../src/game/scoring';
const seeds=[734111,734222,734333];
const hashes={1:'0757721d6a3f78b3d23a0796b7ee83b86b68b5dd38179866350b4d072cf0d06d',13:'2f2ff9885ab450bc89892fecec25477f7e7e14ad2e6e249f549386d63fee4fdb',98:'1c6e080a2862c9e3d80727401e9340d8e57d2dfa4f51909ac0f6f19c49673b3e'};
for(const difficulty of [1,13,98]as const)it('preserves v6 hash and thins only Rabbit food at level '+difficulty,()=>{
  const legacy=generateMeadowTrip('rabbit',difficulty,seeds),current=generateForageTrip('rabbit',difficulty,seeds);
  expect(createHash('sha256').update(JSON.stringify(legacy)).digest('hex')).toBe(hashes[difficulty]);
  for(let i=0;i<3;i++){
    const old=legacy[i],now=current[i];expect(now.level.food.length/old.level.food.length).toBeGreaterThan(.70);expect(now.level.food.length/old.level.food.length).toBeLessThan(.75);
    expect(Math.abs(now.foodValue-old.foodValue)).toBeLessThanOrEqual(6);
    expect({...now,level:{...now.level,id:old.level.id,food:old.level.food,foodValues:undefined},foodValue:old.foodValue}).toEqual({...old,level:{...old.level,foodValues:undefined}});
    for(const f of now.level.food)expect(old.level.food).toContainEqual(f);
    expect((['shoots','clover','dandelion']as const).map(k=>foodPoints(k,now.level))).toEqual([3,4,6]);
    expect((['shoots','clover','dandelion']as const).map(k=>foodPoints(k,old.level))).toEqual([2,3,5]);
  }
  expect(generateMeadowTrip('rabbit',difficulty,seeds)).toEqual(legacy);
});
it('base maps have 42 pickups instead of 58 while retaining 160 points',()=>{
  const old=generateMeadowTrip('rabbit',1,seeds),now=generateForageTrip('rabbit',1,seeds);
  for(let i=0;i<3;i++){expect(old[i].level.food).toHaveLength(58);expect(now[i].level.food).toHaveLength(42);expect(old[i].foodValue).toBe(160);expect(now[i].foodValue).toBe(160);}
});
for(const species of ['mouse','snake','squirrel','fox','owl']as const)it(species+' is unchanged in v7',()=>{
  expect(generateForageTrip(species,1,seeds)).toEqual(generateMeadowTrip(species,1,seeds));
});
for(const version of [6,7]as const)it('v'+version+' pickup scores, receipts, retry, reload and final settlement use that map’s prices',()=>{
  const trip={version,difficulty:1,seeds},maps=(version===6?generateMeadowTrip:generateForageTrip)('rabbit',1,seeds),proof=certifyTrip(maps,trip);
  expect(proof.status).toBe('survived');let s=newGame('rabbit',trip),picked=false;
  for(const action of proof.actions){
    const before=s;s=act(s,action).state;expect(decodeSave(JSON.stringify(s))).toEqual(s);
    expect(s.levelScore).toBe(tallyScore(s.tally,levelOf(s)));
    if(s.levelScore>before.levelScore&&s.levelIndex===before.levelIndex){
      picked=true;expect(s.levelScore-before.levelScore).toBe(before.food.filter(f=>!s.food.some(p=>p.id===f.id)).reduce((n,f)=>n+foodPoints(f.kind,levelOf(before)),0));
      expect(decodeSave(JSON.stringify({...s,levelScore:s.levelScore+1}))).toBeNull();
    }
    if(s.status==='between'){
      const next=act(s,{type:'continue'}).state,failed={...next,status:'caught' as const};
      const retried=act(failed,{type:'retry'}).state;expect(retried.completed).toEqual(s.completed);expect(retried.food).toEqual(levelOf(next).food);expect(decodeSave(JSON.stringify(retried))).toEqual(retried);
    }
  }
  expect(picked).toBe(true);expect(s.status).toBe('won');expect(rawCollected(s)).toBe(s.completed.reduce((n,r)=>n+r.score,0));
  expect(maximumScore(s)).toBeCloseTo(directScoreCeiling('rabbit',1,version),8);
});
it('existing and new high-score records survive inventory rounding differences across all levels',()=>{
  const data=new Map<string,string>(),store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}};
  for(let d=1;d<=98;d++)for(const v of [6,7]){
    const ceiling=Math.round(directScoreCeiling('rabbit',d,v));store.setItem(difficultyBestKey('rabbit',d,v),String(ceiling));
    expect(loadBest(store,'rabbit',d,6)).toBe(ceiling);expect(loadBest(store,'rabbit',d,7)).toBe(ceiling);
  }
});
