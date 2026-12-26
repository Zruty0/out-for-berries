import { describe, expect, it } from 'vitest';
import { act, newGame, totalScore } from '../../src/game/engine';
import { BEST_KEY, decodeSave, loadBest, loadRun, MAX_SCORE, recordBest, SAVE_KEY, saveRun } from '../../src/game/storage';
import type { Store } from '../../src/game/storage';

function memory(): Store {
  const data = new Map<string, string>();
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: k => { data.delete(k); } };
}
function victory() {
  let s = newGame();
  for (let level = 0; level < 3; level++) {
    for (let step = 0; step < 14; step++) s = act(s, { type: 'move', dx: 0, dy: -1 }).state;
    if (level < 2) s = act(s, { type: 'continue' }).state;
  }
  return s;
}
describe('persistence', () => {
  it('saves and restores the exact deterministic continuation', () => {
    const store = memory();
    let state = act(newGame(), { type: 'move', dx: 0, dy: -1 }).state;
    state = act(state, { type: 'hide' }).state;
    expect(saveRun(store, state)).toBe(true);
    const restored = loadRun(store);
    expect(restored.warning).toBe(''); expect(restored.state).toEqual(state);
    expect(act(restored.state!, { type: 'wait' })).toEqual(act(state, { type: 'wait' }));
  });
  it('does not treat absent save as corruption', () => expect(loadRun(memory())).toEqual({ state: null, warning: '' }));
  it('rejects corrupted, oversized, old-version and structurally invalid saves', () => {
    for (const raw of ['', '{', 'null', '[]', '"hello"', 'x'.repeat(100001), JSON.stringify({ ...newGame(), version: 2 })]) expect(decodeSave(raw)).toBeNull();
  });
  it.each([
    { levelIndex: -1 }, { levelIndex: 3 }, { mouse: { x: 100, y: 1 } }, { mouse: { x: 0, y: 0 } },
    { hidden: true }, { turn: -1 }, { levelScore: 9999 }, { tally: { berry: 1, seed: 0, beetle: 0 } },
    { status: 'won' }, { status: 'between' }, { completed: [{}] }, { food: [] }, { beetles: [] },
    { snakes: [] }, { seen: ['300,300'] }, { message: {} }, { retries: -1 },
  ])('rejects inconsistent fields: %j', mutation => expect(decodeSave(JSON.stringify({ ...newGame(), ...mutation }))).toBeNull());
  it('rejects duplicate entity IDs and impossible snake routes', () => {
    let s = newGame(); s.food.push(s.food[0]); expect(decodeSave(JSON.stringify(s))).toBeNull();
    s = newGame(); s.snakes[0].patrolIndex = 999; expect(decodeSave(JSON.stringify(s))).toBeNull();
    s = newGame(); s.snakes[0].searchTurns = -1; expect(decodeSave(JSON.stringify(s))).toBeNull();
  });
  it('warns without throwing on corrupted saves', () => {
    const store = memory(); store.setItem(SAVE_KEY, '{broken'); expect(loadRun(store).warning).toContain('could not be restored');
  });
  it('handles denied or full storage without blocking play', () => {
    const blocked: Store = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); }, removeItem() { throw new Error('denied'); } };
    expect(loadRun(blocked).state).toBeNull(); expect(loadRun(blocked).warning).toContain('unavailable');
    expect(saveRun(blocked, newGame())).toBe(false); expect(loadBest(blocked)).toBe(0);
    expect(recordBest(blocked, victory())).toBe(totalScore(victory()));
  });
  it('records only completed-trip bests and never decreases the best', () => {
    const store = memory(), won = victory();
    expect(recordBest(store, newGame())).toBe(0); expect(store.getItem(BEST_KEY)).toBeNull();
    expect(recordBest(store, won)).toBe(totalScore(won));
    store.setItem(BEST_KEY, String(MAX_SCORE));
    expect(recordBest(store, won)).toBe(MAX_SCORE);
  });
  it.each(['-1', 'NaN', '1.5', 'Infinity', 'null', '999999999', '40oops'])('ignores malformed best %s', raw => {
    const store = memory(); store.setItem(BEST_KEY, raw); expect(loadBest(store)).toBe(0);
  });
});
