import {expect,it} from 'vitest';
import {HELP_CONTENT,helpFoods} from '../../src/help-content';
import {SPRITE_ART} from '../../src/sprite-art';
import {ANIMAL_ROWS} from '../../src/game/unlocks';
import {newGame,levelOf,planSnakes,flightChoices,strikeTargets,canMove} from '../../src/game/engine';
import {foodPoints} from '../../src/game/food';
import {decodeSave} from '../../src/game/storage';
import {helpScene} from '../help-scenes';

it('contains exactly the fifteen authored animals, approved facts, cards, rules and one screenshot description each',()=>{
 expect(Object.keys(HELP_CONTENT).sort()).toEqual([...ANIMAL_ROWS.flat()].sort());
 expect(Object.values(HELP_CONTENT).reduce((n,c)=>n+c.foods.length,0)).toBe(62);
 expect(Object.values(HELP_CONTENT).reduce((n,c)=>n+c.predators.length,0)).toBe(27);
 for(const [species,c]of Object.entries(HELP_CONTENT)){
  expect(c.name.toLowerCase()).toBe(species);expect(c.fact.split('.').filter(Boolean)).toHaveLength(1);expect(c.rules.length).toBeGreaterThan(0);expect(c.shot.length).toBeGreaterThan(15);
  for(const f of [...c.foods,...c.predators])expect(f.sprite in SPRITE_ART).toBe(true);
 }
});
for(const species of ANIMAL_ROWS.flat())it(species+' foods sort by current map points without mutating authored order',()=>{
 const original=JSON.stringify(HELP_CONTENT[species]),level=levelOf(newGame(species,{version:18,difficulty:1,seeds:[835111,835222,835333]})),foods=helpFoods(species,level);
 expect(foods.map(f=>f.points)).toEqual(foods.map(f=>f.points).sort((a,b)=>a-b));
 expect(foods.every(f=>f.points===foodPoints(f.kind,level))).toBe(true);
 expect(helpFoods(species).map(f=>f.points)).toEqual(foods.map(f=>f.points));
 expect(JSON.stringify(HELP_CONTENT[species])).toBe(original);
});
it('uses ascending values and authored order for ties',()=>{
 expect(helpFoods('mouse').map(f=>f.kind)).toEqual(['seed','berry','beetle']);
 expect(helpFoods('bear').map(f=>f.kind)).toEqual(['berry','acorn','mushroom','squirrel','rabbit','raccoon','deer']);
 const level=levelOf(newGame('mouse'));const altered={...level,foodValues:{berry:50,seed:25,beetle:25}};
 expect(helpFoods('mouse',altered).map(f=>[f.kind,f.points])).toEqual([['seed',25],['beetle',25],['berry',50]]);
});
it('uses the active saved map prices, not current or metabolic values',()=>{
 for(const [species,version,expected]of [['rabbit',6,[2,3,5]],['deer',10,[3,4,6]],['moose',12,[3,4,6]],['bear',13,[10,10,20,30,45,45,60]]] as const){
  const level=levelOf(newGame(species,{version,difficulty:1,seeds:[835111,835222,835333]}));expect(helpFoods(species,level).map(f=>f.points)).toEqual(expected);
 }
});
for(const species of ANIMAL_ROWS.flat())it(species+' screenshot fixture is a legal saved current-runtime state matching its illustration',()=>{
 const {state,selection,dx,dy}=helpScene(species),l=levelOf(state);expect(decodeSave(JSON.stringify(state))).toEqual(state);
 expect(state.species??'mouse').toBe(species);expect(state.status).toBe('playing');
 if(species==='mouse'){expect(state.hidden).toBe(true);expect(l.tiles[state.mouse.y][state.mouse.x]).toBe('grass');expect([[-1,-1],[1,-1],[-1,1],[1,1]].some(([dx,dy])=>canMove(state,dx,dy))).toBe(true);}
 if(species==='squirrel'||species==='raccoon'){expect(state.climbed).toBe(true);expect(l.tiles[state.mouse.y][state.mouse.x]).toBe('tree');}
 if(species==='bobcat')expect(l.tiles[state.mouse.y][state.mouse.x]).toBe('rock');
 if(species==='hedgehog'){expect(state.curlUntil).toBeGreaterThan(state.turn);expect(planSnakes(state).some(p=>p.kind==='wolf'&&p.to)).toBe(true);}
 if(species==='snake'){expect(state.hidden).toBe(true);expect(state.stillTurns).toBe(2);expect(strikeTargets(state).length).toBeGreaterThan(0);}
 if(species==='owl'){expect(l.tiles[state.mouse.y][state.mouse.x]).toBe('tree');expect(strikeTargets(state).length).toBeGreaterThan(0);}
 if(species==='bear'||species==='wolf'){expect(state.hunger!.reserve).toBeLessThan(100);if(species==='wolf')expect(state.turn%2).toBe(1);}
 if(species==='falcon'){expect(selection).toBe('flight');const flight=flightChoices(state).find(p=>p.dx===dx&&p.dy===dy)!;expect(flight.arc.length).toBeGreaterThan(0);expect(flight.captures).toHaveLength(1);expect(flight.path.some(p=>state.prey!.some(a=>p.x===a.x&&p.y===a.y))).toBe(false);}
});
