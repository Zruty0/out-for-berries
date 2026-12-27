import { describe, expect, it } from 'vitest';
import { act, newGame, planPrey } from '../../src/game/engine';
import { decodeSave } from '../../src/game/storage';

describe('last actual horizontal movement', () => {
  for (const species of ['mouse', 'snake'] as const) it(species + ' faces horizontal movement, preserves vertical/wait direction and round-trips saves', () => {
    let s = newGame(species);
    expect(decodeSave(JSON.stringify(s))).toEqual(s); // Optional field: old saves still load.
    s = act(s, { type: 'move', dx: 1, dy: 0 }).state;
    expect(s.facing).toBe('right');
    s = act(s, { type: 'move', dx: 0, dy: -1 }).state;
    expect(s.facing).toBe('right');
    s = act(s, { type: 'wait' }).state;
    expect(s.facing).toBe('right');
    s = act(s, { type: 'move', dx: -1, dy: 0 }).state;
    expect(s.facing).toBe('left');
    expect(decodeSave(JSON.stringify(s))).toEqual(s);
  });
  it('rejected moves do not turn the player or mutate the original', () => {
    const s = newGame(); s.mouse = { x: 1, y: 1 }; s.facing = 'right';
    const result = act(s, { type: 'move', dx: -1, dy: 0 });
    expect(result.accepted).toBe(false); expect(result.state).toBe(s); expect(s.facing).toBe('right');
  });
  for (const [dx, dy, expected] of [[2, 0, 'right'], [1, -1, 'right'], [-1, -1, 'left'], [0, -2, 'right']] as const)
    it('pounce direction ' + dx + ',' + dy, () => {
      const s = newGame('snake'); s.stillTurns = 2; s.turn = 2; s.facing = 'right';
      s.food.push({ id: 'facing-target', kind: 'egg', x: s.mouse.x + dx, y: s.mouse.y + dy });
      const result = act(s, { type: 'pounce', dx, dy });
      expect(result.accepted).toBe(true); expect(result.state.facing).toBe(expected);
    });
  it('NPC facing follows actual movement and remains stable on pauses', () => {
    let s = newGame('snake'); s.hidden = true; s.mouse = { x: 2, y: 17 };
    for (let i = 0; i < 30 && s.status === 'playing'; i++) {
      const before = s; s = act(s, { type: 'wait' }).state;
      for (const after of [...s.snakes, ...(s.prey ?? []), ...s.beetles]) {
        const prior = [...before.snakes, ...(before.prey ?? []), ...before.beetles].find(p => p.id === after.id)!;
        expect(after.facing).toBe(after.x < prior.x ? 'left' : after.x > prior.x ? 'right' : prior.facing);
      }
    }
  });
  it('a canceled prey step cannot turn toward its unexecuted plan', () => {
    const s = newGame('snake'); s.mouse = { x: 3, y: 18 }; s.hidden = true;
    const p = s.prey!.find(p => p.kind === 'mouse')!;
    Object.assign(p, { x: 4, y: 17, facing: 'right', roamTarget: { x: 2, y: 17 }, roamRecent: [{ x: 5, y: 17 }] });
    expect(planPrey(s).find(plan => plan.id === p.id)!.to).toEqual({ x: 3, y: 17 });
    const after = act(s, { type: 'move', dx: 0, dy: -1 }).state.prey!.find(a => a.id === p.id)!;
    expect(after).toMatchObject({ x: 4, y: 17, facing: 'right' });
  });
  it('validates optional facing on player and NPCs without changing save version', () => {
    const s = newGame('snake'); s.facing = 'right'; s.prey![0].facing = 'left'; s.snakes[0].facing = 'right';
    expect(decodeSave(JSON.stringify(s))).toEqual(s);
    for (const value of [null, 'north', 0, true]) for (const who of ['player', 'prey', 'predator']) {
      const bad = structuredClone(s);
      const target = who === 'player' ? bad : who === 'prey' ? bad.prey![0] : bad.snakes[0];
      Object.assign(target, { facing: value }); expect(decodeSave(JSON.stringify(bad))).toBeNull();
    }
  });
});
