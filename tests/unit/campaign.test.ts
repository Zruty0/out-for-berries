import { DATA_PREFIX } from '../../src/game/progress-epoch';
import { generateEncounterTrip } from '../../src/game/encounter-generator';
import { describe, expect, it } from 'vitest';
import { act, newGame, levelOf, levelsFor, totalScore, tallyScore } from '../../src/game/engine';
import { completionStar, maximumScore } from '../../src/game/awards';
import { decodeSave, difficultyBestKey, highestCompletedLevel, loadBest, loadStar, recordBest, unlockedLevel, MAX_SCORE } from '../../src/game/storage';
import type { Store } from '../../src/game/storage';
import type { GameState, Species } from '../../src/game/types';
import { directScoreCeiling, mapMultiplier, settlement } from '../../src/game/scoring';
import { MAX_TRIP_LEVEL, validTrip } from '../../src/game/generated';
import { generateDirectTrip } from '../../src/calibration/direct-generator';
import { certifyTrip } from '../../src/calibration/direct-viability';
import { prepareTrip } from '../../src/game/prepare-trip';
import type { DirectReply, DirectRequest } from '../../src/game/prepare-trip';
import { DIRECT_HISTORY_KEY, FreshTrips } from '../../src/fresh-trips';
import type { DirectWorker } from '../../src/fresh-trips';
const memory = (): Store => { const data = new Map<string, string>(); return { getItem: k => data.get(k) ?? null, setItem: (k,v) => { data.set(k,v); }, removeItem: k => { data.delete(k); } }; };
function finish(species: Species, difficulty: number): GameState {
  const trip = prepareTrip({ species, difficulty, baseSeed: 123456789, exclude: [] });
  const maps = generateDirectTrip(species, difficulty, trip.seeds), proof = certifyTrip(maps, trip);
  expect(proof.status).toBe('survived');
  let state = newGame(species, trip);
  for (const action of proof.actions) {
    const next = act(state, action); expect(next.accepted).toBe(true); state = next.state;
    if (state.status !== 'won') expect(totalScore(state)).toBe(settlement(state).raw);
    if (state.status === 'between') {
      expect(completionStar(state)).toBeNull();
      expect(decodeSave(JSON.stringify(state))).toEqual(state);
    }
  }
  expect(state.status).toBe('won');
  expect(decodeSave(JSON.stringify(state))).toEqual(state);
  return state;
}
describe('ascending levels and per-animal progression', () => {
  it.each(['mouse','snake'] as const)('%s uses N/N+1/N+2 and awards only a final homecoming', species => {
    for (const start of [2, 4, 5, 9, 10]) {
      const state = finish(species, start), catalog = levelsFor(species, state.trip);
      expect(catalog.map(l => l.name)).toEqual([start, start+1, start+2].map(n => 'Woodland ' + n));
      const exact = state.completed.reduce((n,r,i) => n + r.score * mapMultiplier(state.trip,i), 0);
      expect(totalScore(state)).toBe(Math.round(exact));
      expect(maximumScore(state)).toBeCloseTo(directScoreCeiling(species,start), 8);
      const store = memory(); recordBest(store, state);
      expect(highestCompletedLevel(store,species)).toBe(start);
      expect(unlockedLevel(store,species)).toBe(start+1);
      expect(unlockedLevel(store,species === 'mouse' ? 'snake' : 'mouse')).toBe(1);
    }
  });
  it('forfeits only the failed attempt, keeps prior receipts and never multiplies death deductions', () => {
    const won = finish('mouse', 5), trip = won.trip!;
    const maps = generateDirectTrip('mouse',5,trip.seeds);
    let state = newGame('mouse',trip);
    for (const action of certifyTrip(maps, trip).actions) {
      if (state.status !== 'playing') break;
      state = act(state,action).state;
    }
    expect(state.status).toBe('between');
    state = act(state,{ type:'continue' }).state;
    const receipts = structuredClone(state.completed), before = totalScore(state);
    state.status = 'caught'; state.levelScore = 100;
    expect(totalScore(state)).toBe(before-10);
    state = act(state,{ type:'retry' }).state;
    expect(state.completed).toEqual(receipts); expect(state.levelScore).toBe(0);
    expect(totalScore(state)).toBe(before-10);
    expect(decodeSave(JSON.stringify(state))).toEqual(state);
    const settled = { ...won, retries: 2 };
    expect(settlement(settled).exact).toBeCloseTo(settlement(won).exact-20, 10);
  });
  it('uses exact weighted totals for inclusive medal thresholds and rounds only once', () => {
    const state = finish('snake', 4), maximum = maximumScore(state);
    state.completed.forEach(r => { r.score=0; });
    for (const [fraction, star] of [[.49999,'bronze'], [.5,'silver'], [.89999,'silver'], [.9,'gold']] as const) {
      state.completed[0].score = maximum * fraction / mapMultiplier(state.trip,0);
      expect(completionStar(state)).toBe(star);
    }
  });
  it('bronze and negative-score completions unlock the next level; unfinished trips never do', () => {
    const store = memory(), state = finish('mouse', 3);
    state.status = 'between'; recordBest(store,state); expect(unlockedLevel(store,'mouse')).toBe(1);
    state.status='won'; state.retries=100; recordBest(store,state);
    expect(loadStar(store,'mouse',3)).toBe('bronze'); expect(unlockedLevel(store,'mouse')).toBe(4);
    expect(loadBest(store,'mouse',3,2)).toBe(0);
    expect(unlockedLevel(store,'snake')).toBe(1);
  });
  it('retains old stars/completion while isolating incomparable new scores', () => {
    const store=memory();
    store.setItem(DATA_PREFIX+'best:mouse:d5:v1:star','gold');
    store.setItem(difficultyBestKey('mouse',5),'530');
    expect(unlockedLevel(store,'mouse')).toBe(6); expect(loadBest(store,'mouse',5,2)).toBe(0);
    const state=finish('mouse',5); recordBest(store,state);
    expect(loadStar(store,'mouse',5)).toBe('gold'); expect(loadBest(store,'mouse',5)).toBe(530);
    expect(loadBest(store,'mouse',5,2)).toBe(Math.max(0,totalScore(state)));
    store.setItem(DATA_PREFIX+'best:snake:v1:star','silver');
    expect(unlockedLevel(store,'snake')).toBe(2); expect(loadStar(store,'snake',1)).toBe('silver');
  });
  it('retains session completion when persistence is blocked', () => {
    const store: Store = { getItem(){ throw Error('blocked'); }, setItem(){ throw Error('blocked'); }, removeItem(){} };
    recordBest(store,finish('snake',2)); expect(unlockedLevel(store,'snake')).toBe(3);
    expect(loadStar(store,'snake',2)).not.toBeNull();
  });
  it('supports the last level and large valid inventories without unbounded metadata', () => {
    expect(validTrip({ version:2,difficulty:MAX_TRIP_LEVEL,seeds:[1,2,3] })).toBe(true);
    expect(validTrip({ version:2,difficulty:MAX_TRIP_LEVEL+1,seeds:[1,2,3] })).toBe(false);
    const state=newGame('snake',{ version:2,difficulty:98,seeds:[1,2,3] }), level=levelOf(state);
    for (const food of [...state.food,...state.prey!]) state.tally[food.kind] = (state.tally[food.kind] ?? 0) + 1;
    state.levelScore=tallyScore(state.tally);
    state.food=[]; state.prey=[];
    expect(state.levelScore).toBeGreaterThan(MAX_SCORE);
    state.seen=level.tiles.flatMap((row,y)=>row.map((_,x)=>x+','+y));
    expect(decodeSave(JSON.stringify(state))).toEqual(state);
    const store=memory(); store.setItem(DATA_PREFIX+'best:snake:d98:v1:star','bronze');
    expect(unlockedLevel(store,'snake')).toBe(98);
  });
});
class Worker implements DirectWorker {
  onmessage: DirectWorker['onmessage']=null; onerror: DirectWorker['onerror']=null;
  requests:DirectRequest[]=[]; stopped=false;
  postMessage(r:DirectRequest){ this.requests.push(r); }
  terminate(){this.stopped=true;}
  send(data:DirectReply){this.onmessage?.({data} as MessageEvent<DirectReply>);}
}
describe('on-demand direct trip worker boundary',()=>{
  it('remembers consumed seeds across starts/reloads without prepared stock',()=>{
    const store=memory(), worker=new Worker(), trips=new FreshTrips(store,()=>worker);
    expect(trips.take('mouse',1)).toBeNull(); trips.start('mouse',1);
    expect(worker.requests[0].exclude).toEqual([]);
    worker.send({type:'ready',seeds:[100,101,102]}); expect(trips.take('mouse',1)).toEqual([100,101,102]);
    const another=new Worker(), restored=new FreshTrips(store,()=>another); restored.start('mouse',1);
    expect(another.requests[0].exclude).toEqual([100,101,102]);
    another.send({type:'ready',seeds:[100,201,202]}); expect(restored.error).not.toBe('');
    expect(restored.take('mouse',1)).toBeNull();
    expect(JSON.parse(store.getItem(DIRECT_HISTORY_KEY)!)['mouse:1']).toEqual([100,101,102]);
  });
  it('cancellation ignores late replies and malformed worker data is never accepted',()=>{
    const worker=new Worker(), trips=new FreshTrips(memory(),()=>worker); let changes=0; trips.onchange=()=>changes++;
    trips.start('snake',2); trips.stop(); worker.send({type:'ready',seeds:[1,2,3]});
    expect(changes).toBe(0); expect(trips.take('snake',2)).toBeNull();
    for(const seeds of [[1,1,2],[-1,2,3],[1,2],[1,2,0x100000000]]) {
      trips.start('snake',2); worker.send({type:'ready',seeds}); expect(trips.error).not.toBe('');
    }
  });
  it('validates requests and skips excluded seeds using viability only',()=>{
    expect(()=>prepareTrip({species:'mouse',difficulty:99,baseSeed:1,exclude:[]})).toThrow();
    const result=prepareTrip({species:'snake',difficulty:2,baseSeed:1,exclude:[1]});
    expect(result.version).toBe(19); expect(result.seeds).not.toContain(1);
    expect(certifyTrip(generateEncounterTrip('snake',2,result.seeds),result).status).toBe('survived');
  });
});
