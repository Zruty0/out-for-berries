import { expect,it } from 'vitest';
import { generateBuffetTrip,buffetInventory } from '../../src/game/buffet-generator';
import { generateFollowupTrip } from '../../src/game/followup-generator';
import { newGame,act,levelOf,key } from '../../src/game/engine';
import { generatedLevels } from '../../src/game/generated';
import { decodeSave } from '../../src/game/storage';
import { foodValue,validateMap } from '../../src/calibration/generator';
import { foodPoints } from '../../src/game/food';
import { directScoreCeiling } from '../../src/game/scoring';
import { NUTRITION } from '../../src/game/hunger';
import { queueFoodReturn,returnFood } from '../../src/game/food-return';
import { buffetScene } from '../buffet-scenes';
import type { Species } from '../../src/game/types';
const seeds=[835111,835222,835333];
for(const difficulty of [1,25,50,98])it(`Bear buffet ${difficulty} preserves food slots, Deer, terrain/rivals and v15 while shifting smaller prey to forage`,()=>{
 const old=generateFollowupTrip('bear',difficulty,seeds),maps=generateBuffetTrip('bear',difficulty,seeds);
 expect(generateBuffetTrip('bear',difficulty,seeds)).toEqual(maps);expect(generateFollowupTrip('bear',difficulty,seeds)).toEqual(old);
 expect(generatedLevels('bear',{version:15,difficulty,seeds})).toEqual(old.map(m=>m.level));
 for(const [i,m] of maps.entries()){
  const l=m.level,before=old[i].level,stock=[...l.food,...l.prey!],previous=[...before.food,...before.prey!];
  expect(validateMap(l)).toEqual([]);expect(l.tiles).toEqual(before.tiles);expect(l.start).toEqual(before.start);expect(l.exits).toEqual(before.exits);
  expect(stock.map(key).sort()).toEqual(previous.map(key).sort());expect(stock).toHaveLength(previous.length);
  expect(l.food.length/stock.length).toBeGreaterThanOrEqual(.6);expect(l.food.length/stock.length).toBeLessThan(.7);
  expect(l.prey!.filter(p=>p.kind==='deer').map(key)).toEqual(before.prey!.filter(p=>p.kind==='deer').map(key));
  for(const kind of ['rabbit','squirrel','raccoon'])expect(l.prey!.filter(p=>p.kind===kind)).toHaveLength(Math.ceil(before.prey!.filter(p=>p.kind===kind).length/2));
  expect(l.competitors!.map(({id,...p})=>p)).toEqual(before.competitors!.map(({id,...p})=>p));
  for(const [kind,n] of Object.entries(buffetInventory('bear',l.width,l.height)))expect(stock.filter(p=>p.kind===kind)).toHaveLength(n!);
  expect(m.foodValue).toBe(foodValue(l));
  const forage=l.food.reduce((n,f)=>n+foodPoints(f.kind,l),0),deer=l.prey!.filter(p=>p.kind==='deer').length*60;
  expect(forage).toBeLessThan(m.foodValue*.5);expect(m.foodValue-deer).toBeLessThan(m.foodValue*.9);
 }
 expect(maps.reduce((n,m,i)=>n+m.foodValue*1.025**(difficulty+i-1),0)).toBeCloseTo(directScoreCeiling('bear',difficulty,16),7);
 const s=newGame('bear',{version:16,difficulty,seeds});expect(decodeSave(JSON.stringify(s))).toEqual(s);
});
for(const species of ['mouse','snake','squirrel','fox','owl','rabbit','raccoon','deer','bobcat','hedgehog','badger','moose','wolf'] as Species[])it(`${species} v16 delegates exact v15 generation`,()=>{
 expect(generateBuffetTrip(species,3,seeds)).toEqual(generateFollowupTrip(species,3,seeds));
});
it('Bear gathers multiple original forage identities in one move with exact nutrition, score and reload',()=>{
 const {state,foods,dx,dy}=buffetScene(),next=act(state,{type:'move',dx,dy}).state,l=levelOf(state);
 expect(foods.length).toBeGreaterThanOrEqual(2);expect(next.turn).toBe(1);
 expect(next.hunger!.reserve).toBe(75+foods.reduce((n,f)=>n+NUTRITION.bear[f.kind]!,0)-3);
 expect(next.levelScore).toBe(foods.reduce((n,f)=>n+foodPoints(f.kind,l),0));
 for(const f of foods)expect(next.food.some(p=>p.id===f.id)).toBe(false);
 expect(decodeSave(JSON.stringify(next))).toEqual(next);const broken=structuredClone(next);broken.hunger!.reserve++;expect(decodeSave(JSON.stringify(broken))).toBeNull();
});
it('v16 forage eaten by an NPC returns with its original identity, never free player nutrition',()=>{
 const s=newGame('bear',{version:16,difficulty:3,seeds}),l=levelOf(s),f=s.food[0];expect(queueFoodReturn(s,f.id)).toBe(true);
 for(let i=0;i<3;i++){s.turn++;s.hunger!.reserve-=3;s.hunger!.expense++;returnFood(s,l,new Set());}
 expect(s.food.some(p=>p.id===f.id&&p.kind===f.kind)).toBe(true);expect(s.hunger!.reserve).toBe(66);expect(s.levelScore).toBe(0);expect(decodeSave(JSON.stringify(s))).toEqual(s);
});
