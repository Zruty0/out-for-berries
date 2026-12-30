import { generateEncounterTrip } from '../../src/game/encounter-generator';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generateCurrentWoodlandTrip } from '../../src/game/woodland-population';
import { generateSqueezeWoodlandTrip, groundDistances, OPENING_GAP_STEPS, squeezeGapCount, squeezeGaps } from '../../src/game/squeeze-generator';
import { generatedLevels, validTrip } from '../../src/game/generated';
import { prepareTrip } from '../../src/game/prepare-trip';
import { certifyTrip } from '../../src/calibration/direct-viability';
import { validateMap } from '../../src/calibration/generator';
import { createEngine, key, newGame, passable, tileAt } from '../../src/game/engine';
import { decodeSave } from '../../src/game/storage';
import type { Species } from '../../src/game/types';
const seeds=[734111,734222,734333];
const frozen:Record<Exclude<Species,'rabbit'|'raccoon'|'deer'|'bobcat'|'hedgehog'|'badger'|'moose'>,string>={mouse:'564848bf7878f4032af0c5f30774cfaed0e49c324c3afb4b8ffde45ce5770384',snake:'df26eaadfa02307547dfa7098dffa24bf43536abe10fd266e0ed9bc97766318f',squirrel:'af9a7532817f80ff3bc633640f09eececde5e0b9ba47d8e9cd1ba75e8a05431c',fox:'fb930da187bdbd00062fb373e696fa679833d9f91d2bbd2372c6642a7c1f240b',owl:'c77dd31724be0fd26dcb600c925cdae568cdb424651cd011057beb382d095ab0'};
describe('versioned Mouse squeeze terrain',()=>{
  for(const species of Object.keys(frozen) as Exclude<Species,'rabbit'|'raccoon'|'deer'|'bobcat'|'hedgehog'|'badger'|'moose'>[])it(`${species} v4 stays byte-for-byte frozen and resumable`,()=>{
    const old=generateCurrentWoodlandTrip(species,1,seeds);
    expect(createHash('sha256').update(JSON.stringify(old)).digest('hex')).toBe(frozen[species]);
    const saved=newGame(species,{version:4,difficulty:1,seeds}),before=JSON.stringify(generatedLevels(species,saved.trip!));
    generateSqueezeWoodlandTrip(species,1,seeds);
    expect(JSON.stringify(generatedLevels(species,saved.trip!))).toBe(before);
    expect(decodeSave(JSON.stringify(saved))).toEqual(saved);
  });
  for(const species of ['snake','squirrel','fox','owl'] as const)it(`${species} retains exactly its v4 terrain, inventory and actors in v5`,()=>{
    for(const start of [1,4,98])expect(generateSqueezeWoodlandTrip(species,start,seeds)).toEqual(generateCurrentWoodlandTrip(species,start,seeds));
    expect(generatedLevels(species,{version:5,difficulty:1,seeds})).toEqual(generatedLevels(species,{version:4,difficulty:1,seeds}));
  });
  // Independent seeds keep each bounded correctness check small; retain every fixture/assertion.
  for(const difficulty of [1,4,13,48,98])for(const baseSeed of [1,7,101])it(`Mouse level ${difficulty} seed ${baseSeed} prepares three connected maps with early and spread squeeze opportunities`,()=>{
      const trip=prepareTrip({species:'mouse',difficulty,baseSeed,exclude:[]}),maps=generateSqueezeWoodlandTrip('mouse',difficulty,trip.seeds),old=generateCurrentWoodlandTrip('mouse',difficulty,trip.seeds);
      expect(trip.version).toBe(12);expect(validTrip(trip)).toBe(true);expect(maps.map(m=>m.difficulty)).toEqual([difficulty,difficulty+1,difficulty+2]);
      for(const [i,map] of maps.entries()){
        const level=map.level,before=old[i].level,gaps=squeezeGaps(level),dist=groundDistances(level),previous=groundDistances(before);
        expect(gaps.filter(g=>dist.has(key(g.a))&&dist.has(key(g.b))).length).toBeGreaterThanOrEqual(squeezeGapCount(level));
        expect(Math.min(...gaps.flatMap(g=>[dist.get(key(g.a))??Infinity,dist.get(key(g.b))??Infinity]))).toBeLessThanOrEqual(OPENING_GAP_STEPS);
        expect(validateMap(level)).toEqual([]);expect(map.escapeRoute).toEqual(old[i].escapeRoute);
        expect(map.escapeRoute.every(p=>passable(level,p))).toBe(true);
        for(const k of previous.keys()){const [x,y]=k.split(',').map(Number);if(passable(level,{x,y}))expect(dist.has(k)).toBe(true);}
        expect(level.food).toEqual(before.food);expect(level.beetles).toEqual(before.beetles);expect(level.snakes).toEqual(before.snakes);
        expect(level.start).toEqual(before.start);expect(level.exits).toEqual(before.exits);
        expect(level.treeKinds).toEqual(before.treeKinds);expect(level.treeSpecies).toEqual(before.treeSpecies);expect(map.foodValue).toBe(old[i].foodValue);
        for(const g of gaps){
          for(const p of g.rocks)expect(tileAt(level,p)).toBe('rock');
        }
        const engine=createEngine({mouse:[level],snake:[level]}),s=engine.newGame();
        for(const gap of gaps){s.mouse=gap.a;expect(engine.canMove(s,gap.b.x-gap.a.x,gap.b.y-gap.a.y)).toBe(true);}
      }
      expect(certifyTrip(maps,trip).status).toBe('survived');
      const state=newGame('mouse',trip);expect(decodeSave(JSON.stringify(state))).toEqual(state);
  },60000);
  it('is deterministic, uses the current dispatch, and retries unsuitable structural openings without weakening guarantees',()=>{
    const request={species:'mouse' as const,difficulty:13,baseSeed:6,exclude:[]};
    const a=prepareTrip(request),b=prepareTrip(request);expect(a).toEqual(b);
    const maps=generateEncounterTrip('mouse',13,a.seeds);expect(generatedLevels('mouse',a)).toEqual(maps.map(m=>m.level));
    expect(maps.every(m=>squeezeGaps(m.level).length>=squeezeGapCount(m.level))).toBe(true);
    expect(a.seeds).not.toEqual([6,99997,199988]);
  });
});
