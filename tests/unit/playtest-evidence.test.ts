import { expect,it } from 'vitest';
import routes from '../../calibration/playtest-v14/hungry-start-75.json';
import firstCandidate from '../../calibration/playtest-v14/candidate-3-4.json';
import { createEngine,key,visibleTiles as currentVisibleTiles,levelOf } from '../../src/game/engine';
import { treeCornerPeek } from '../../src/game/geometry';
// Immutable v14 witnesses retain their original movement/cadence, not current gameplay.
const {act,newGame,wolfPath,visibleTiles}=createEngine(undefined,{historicalPlaytest:true});
import { decodeSave } from '../../src/game/storage';
import { hungerLabel } from '../../src/game/hunger';
import { settlement } from '../../src/game/scoring';
import { playtestEnding } from '../playtest-scenes';
import type { Action,GeneratedTrip,Species } from '../../src/game/types';
it('retains every fixed initial candidate, including high Bear starvation, rather than selecting successes',()=>{
 expect(firstCandidate.results).toHaveLength(6);expect(firstCandidate.results.map(r=>[r.species,r.trip.difficulty])).toEqual(routes.results.map(r=>[r.species,r.trip.difficulty]));
 expect(firstCandidate.results.find(r=>r.species==='bear'&&r.trip.difficulty===98)).toMatchObject({status:'uncertified',starvation:true,reserve:0});
});
for(const proof of routes.results)it('v14 fixed '+proof.species+' level '+proof.trip.difficulty+' actual-engine nutrition/visibility/receipts witness replays exactly',()=>{
 let s=newGame(proof.species as Species,proof.trip as GeneratedTrip),hungry=0,refills=0,min=s.hunger!.reserve;
 expect(proof.profile.initial).toBe(75);expect(s.hunger!.reserve).toBe(75);expect(hungerLabel(s)).toBe('Hungry');
 for(const a of proof.actions){
  const action=a as Action;if(action.type!=='continue'&&hungerLabel(s)==='Hungry')hungry++;
  if(s.species==='wolf'&&action.type==='move'){const visible=visibleTiles(s);expect(wolfPath(s,action.dx,action.dy)!.every(p=>visible.has(key(p)))).toBe(true);}
  const before=s,next=act(s,action);expect(next.accepted).toBe(true);s=next.state;
  if(action.type!=='continue'&&s.levelScore>before.levelScore)refills++;min=Math.min(min,s.hunger!.reserve);
  const added=[...currentVisibleTiles(s)].filter(k=>!s.seen.includes(k));
  for(const k of added){const [x,y]=k.split(',').map(Number);expect(treeCornerPeek(levelOf(s),s.mouse,{x,y})).toBe(true);expect(treeCornerPeek(levelOf(s),s.mouse,{x,y},false)).toBe(false);}
  expect(decodeSave(JSON.stringify(s))).toEqual({...s,seen:[...new Set([...s.seen,...added])].sort()});
  if(action.type==='continue'){expect(s.hunger!.entry).toBe(before.hunger!.reserve);expect(act({...s,status:'caught'},{type:'retry'}).state.hunger).toEqual({...s.hunger,expense:0,overflow:0,reserve:s.hunger!.entry});}
 }
 expect(s.status).toBe(proof.ending);expect(s.hunger!.reserve).toBe(proof.reserve);expect(settlement(s)).toEqual(proof.score);
 expect(hungry).toBe(proof.hungryTurns);expect(refills).toBe(proof.refills);expect(min).toBe(proof.minReserve);expect(hungerLabel(s)).toBe('Sated');expect(proof.status).toBe('survived');
},60000);
for(const species of ['wolf','bear']as const)for(const hungry of [false,true])it(species+' v14 real '+(hungry?'Hungry':'Sated')+' exit preserves ending/carry and strict receipt ledger',()=>{
 const {state:s}=playtestEnding(species,hungry);expect(s.status).toBe(species==='bear'&&hungry?'home-hungry':'won');expect(hungerLabel(s)).toBe(hungry?'Hungry':'Sated');expect(decodeSave(JSON.stringify(s))).toEqual(s);
 const corrupt=structuredClone(s);corrupt.completed[0].hunger!.reserve++;expect(decodeSave(JSON.stringify(corrupt))).toBeNull();
});
