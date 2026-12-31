import { DATA_PREFIX } from '../../src/game/progress-epoch';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createEngine, act, newGame, totalScore, levelOf } from '../../src/game/engine';
import { completionStar, maximumScore, formatScore, formatMultiplier, starGlyphs } from '../../src/game/awards';
import { decodeSave, recordBest, loadBest, loadStar } from '../../src/game/storage';
import type { Store } from '../../src/game/storage';
import type { Action, GameState, GeneratedTrip, Species } from '../../src/game/types';
import { POOL_KEY, TrailPool } from '../../src/trail-pool';
import type { TrailWorker } from '../../src/trail-pool';
import type { GenerationReply, GenerationRequest } from '../../src/generation.worker';
import { TRAIL_PRESETS } from '../../src/game/trail-presets';
import { summarize, payout } from '../../src/calibration/metrics';
import { SCORE_RATE, scoreMultiplier, settlement } from '../../src/game/scoring';
const evidence = JSON.parse(readFileSync(new URL('../../calibration/training.json', import.meta.url), 'utf8')) as {
  maps: { species: Species; difficulty: number; seed: number; screeningTrials: { raw: number }[]; fullClearWitness: { actions: Action[] } }[];
};
const memoryStore = (): Store => {
  const data = new Map<string, string>();
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: k => { data.delete(k); } };
};
function won(species: Species, difficulty: number): GameState {
  // Historical v1 certificates build scoring receipts; live gameplay uses the new NPC rules.
  const historical=createEngine(undefined,{historicalNpcSnakes:true});
  const maps = evidence.maps.filter(m => m.species === species && m.difficulty === difficulty);
  let state = newGame(species, { version: 1, difficulty, seeds: maps.map(m => m.seed) });
  for (let i = 0; i < 3; i++) {
    for (const action of maps[i].fullClearWitness.actions) {
      const next = historical.act(state, action); expect(next.accepted).toBe(true); state = next.state;
    }
    expect(state.levelScore).toBe(160);
    expect(decodeSave(JSON.stringify(state))).toEqual(state);
    if (i < 2) {
      expect(state.status).toBe('between'); expect(totalScore(state)).toBe(160 * (i + 1));
      state = act(state, { type: 'continue' }).state;
      expect(totalScore(state)).toBe(160 * (i + 1));
    }
  }
  expect(state.status).toBe('won');
  return state;
}
describe('generated three-trail progression and awards', () => {
  it.each(['mouse', 'snake'] as const)('%s historical v1 certificates retain their receipts and scoring through all three stages', species => {
    for (let d = 1; d <= 5; d++) {
      const state = won(species, d);
      expect(totalScore(state)).toBe(Math.round(480 * 1.025 ** (d - 1)));
      expect(maximumScore(state)).toBe(480 * 1.025 ** (d - 1));
      expect(completionStar(state)).toBe('gold');
    }
  });
  it('uses inclusive 50/90% thresholds, survival-only bronze, and no premature stars', () => {
    const state = won('mouse', 1);
    const setScore = (score: number) => { state.completed[0].score = score; state.completed[1].score = 0; state.completed[2].score = 0; };
    setScore(0); expect(completionStar(state)).toBe('bronze');
    setScore(239); expect(completionStar(state)).toBe('bronze');
    setScore(240); expect(completionStar(state)).toBe('silver');
    setScore(431); expect(completionStar(state)).toBe('silver');
    setScore(432); expect(completionStar(state)).toBe('gold');
    state.status = 'caught'; expect(completionStar(state)).toBeNull();
    state.status = 'between'; expect(completionStar(state)).toBeNull();
  });
  it('forfeits current food, charges fixed death penalties once and preserves them across retry/reload', () => {
    const trip: GeneratedTrip = { version: 1, difficulty: 5, seeds: TRAIL_PRESETS[4].seeds.slice(0, 3) };
    let state = newGame('mouse', trip);
    state.status = 'caught'; state.levelScore = 100;
    expect(totalScore(state)).toBe(-10);
    state = act(state, { type: 'retry' }).state;
    expect(totalScore(state)).toBe(-10); expect(state.trip).toEqual(trip);
    expect(decodeSave(JSON.stringify(state))).toEqual(state);
    state.levelScore = 20;
    expect(totalScore(state)).toBe(10); // No multiplier during play.
    state.status = 'caught'; expect(totalScore(state)).toBe(-20);
    state = act(state, { type: 'retry' }).state; expect(totalScore(state)).toBe(-20);
  });
  it('keeps best score and highest star separate for every animal and difficulty', () => {
    const storage = memoryStore(), state = won('snake', 3);
    recordBest(storage, state);
    expect(loadBest(storage, 'snake', 3)).toBe(504);
    expect(loadStar(storage, 'snake', 3)).toBe('gold');
    expect(loadBest(storage, 'snake', 2)).toBe(0);
    expect(loadStar(storage, 'mouse', 3)).toBeNull();
    state.completed.forEach(r => { r.score = 0; });
    recordBest(storage, state); expect(loadStar(storage, 'snake', 3)).toBe('gold');
    expect(loadBest(storage, 'snake', 3)).toBe(504);
  });
  it('settles once, keeps penalties unmultiplied and grades before integer rounding', () => {
    const state = won('mouse', 5);
    state.retries = 1;
    expect(settlement(state)).toMatchObject({ raw: 480, penalties: 10, score: 520 });
    expect(totalScore(state)).toBe(Math.round(480 * 1.025 ** 4 - 10));
    expect(totalScore(decodeSave(JSON.stringify(state))!)).toBe(520);
    state.retries = 0;
    for (let difficulty = 1; difficulty <= 5; difficulty++) {
      state.trip!.difficulty = difficulty;
      for (const [raw, grade] of [[239, 'bronze'], [240, 'silver'], [431, 'silver'], [432, 'gold']] as const) {
        state.completed[0].score = raw; state.completed[1].score = 0; state.completed[2].score = 0;
        expect(completionStar(state)).toBe(grade);
      }
    }
    expect(formatScore(529.8301875)).toBe('530');
    expect(formatScore(-.1)).toBe('0');
    expect(formatMultiplier(scoreMultiplier(1))).toBe('100%');
    expect(formatMultiplier(scoreMultiplier(2))).toBe('102.5%');
    expect(formatMultiplier(scoreMultiplier(5))).toBe('110.38%');
    expect(['bronze', 'silver', 'gold'].map(s => starGlyphs(s as 'bronze' | 'silver' | 'gold'))).toEqual(['★', '★★', '★★★']);
  });
  it('does not mix obsolete steep-curve records with new scores, but retains earned stars', () => {
    const storage = memoryStore();
    storage.setItem(DATA_PREFIX+'best:snake:d3:v1', '300');
    storage.setItem(DATA_PREFIX+'best:snake:d3:v1:star', 'silver');
    expect(loadBest(storage, 'snake', 3)).toBe(0);
    expect(loadStar(storage, 'snake', 3)).toBe('silver');
    recordBest(storage, won('snake', 3));
    expect(loadBest(storage, 'snake', 3)).toBe(504);
    expect(storage.getItem(DATA_PREFIX+'best:snake:d3:v1')).toBe('300');
  });
  it('steadily increases the attainable maximum without forcing average rewards upward', () => {
    expect(SCORE_RATE).toBe(1.025);
    for (const species of ['mouse', 'snake'] as const) {
      const means: number[] = [];
      for (let d = 1; d <= 5; d++) {
        const raw = evidence.maps.filter(m => m.species === species && m.difficulty === d).flatMap(m => m.screeningTrials.map(t => t.raw));
        means.push(summarize(raw.map(x => payout(x, d, { kind: 'exponential', rate: SCORE_RATE }))).mean);
        if (d > 1) expect(Math.round(480 * scoreMultiplier(d))).toBeGreaterThan(Math.round(480 * scoreMultiplier(d - 1)));
      }
      expect(means.at(-1)).toBeLessThan(means[0]);
    }
  });
  it('validates trip metadata and rejects catalog substitutions while retaining old saves', () => {
    const state = newGame('mouse', { version: 1, difficulty: 1, seeds: TRAIL_PRESETS[0].seeds.slice(0, 3) });
    const before = levelOf(state);
    expect(decodeSave(JSON.stringify(state))).toEqual(state);
    for (const bad of [{ version: 3, difficulty: 1, seeds: [1, 2, 3] }, { version: 1, difficulty: 6, seeds: [1, 2, 3] },
      { version: 1, difficulty: 1, seeds: [1, 1, 2] }, { version: 1, difficulty: 1, seeds: [-1, 2, 3] }, { version: 1, difficulty: 1, seeds: [1, 2] }])
      expect(decodeSave(JSON.stringify({ ...state, trip: bad }))).toBeNull();
    expect(decodeSave(JSON.stringify({ ...state, trip: { ...state.trip, seeds: [7, 8, 9] } }))).toBeNull();
    expect(levelOf(state)).toEqual(before);
    expect(decodeSave(JSON.stringify(newGame()))).toEqual(newGame());
  });
});
class FakeWorker implements TrailWorker {
  onmessage: TrailWorker['onmessage'] = null; onerror: TrailWorker['onerror'] = null;
  requests: GenerationRequest[] = []; stopped = false;
  postMessage(request: GenerationRequest) { this.requests.push(request); }
  terminate() { this.stopped = true; }
  send(data: GenerationReply) { this.onmessage?.({ data } as MessageEvent<GenerationReply>); }
}
describe('fresh seed stock', () => {
  it('uses only screening data for runtime acceptance ceilings, never independent audits', () => {
    for (const preset of TRAIL_PRESETS) {
      const raw = evidence.maps.filter(m => m.species === preset.species && m.difficulty === preset.difficulty)
        .flatMap(m => m.screeningTrials.map(t => t.raw));
      expect(preset.raw).toEqual(summarize(raw));
      expect(preset.raw.n).toBe(576);
    }
  });
  it('starts immediately from certified stock, refills in a worker and never reuses consumed seeds', () => {
    const store = memoryStore(), worker = new FakeWorker(), pool = new TrailPool(store, () => worker);
    const first = pool.take('mouse', 1)!; expect(first).toHaveLength(3);
    pool.warm('mouse', 1); expect(worker.requests).toHaveLength(1);
    expect(worker.requests[0].exclude).toEqual(expect.arrayContaining(first));
    worker.send({ type: 'ready', seed: 555 });
    worker.send({ type: 'ready', seed: 556 });
    expect(worker.stopped).toBe(true);
    const second = pool.take('mouse', 1)!;
    expect(second.some(s => first.includes(s))).toBe(false);
    const restored = new TrailPool(store, () => new FakeWorker());
    expect(restored.available('mouse', 1)).toBe(0);
    expect(JSON.parse(store.getItem(POOL_KEY)!)['mouse:1'].used).toHaveLength(6);
  });
  it('ignores stale worker replies after cancellation and reports errors without changing stock', () => {
    const worker = new FakeWorker(), pool = new TrailPool(memoryStore(), () => worker);
    pool.take('snake', 1); pool.warm('snake', 1); pool.stop();
    worker.send({ type: 'ready', seed: 999 }); expect(pool.available('snake', 1)).toBe(1);
    pool.warm('snake', 1); worker.send({ type: 'error', message: 'Try again' });
    expect(pool.error).toBe('Try again'); expect(pool.available('snake', 1)).toBe(1);
  });
  it('retains consumed history in memory when writes fail but reads still succeed', () => {
    const initial = memoryStore(), worker = new FakeWorker();
    const seedPool = new TrailPool(initial, () => worker); seedPool.take('mouse', 1);
    const broken: Store = { getItem: k => initial.getItem(k), setItem() { throw Error('quota'); }, removeItem() {} };
    const pool = new TrailPool(broken, () => worker);
    pool.warm('mouse', 1); worker.send({ type: 'ready', seed: 555 }); worker.send({ type: 'ready', seed: 556 });
    expect(pool.take('mouse', 1)).toHaveLength(3);
    expect(pool.available('mouse', 1)).toBe(0);
  });
});
