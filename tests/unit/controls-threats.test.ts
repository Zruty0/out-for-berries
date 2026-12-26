import { describe, expect, it } from 'vitest';
import { act, key, newGame, planSnakes, snakeSeesMouse, visibleTiles } from '../../src/game/engine';
import { LEVELS } from '../../src/game/levels';
import { decodeSave } from '../../src/game/storage';
import { boardLayout, boardPoint, clampZoom, MapGesture, tapDirection, swipeDirection } from '../../src/view';
import type { Action, GameState } from '../../src/game/types';

describe('map controls and camera', () => {
  it.each([
    [{ x: 3, y: 0 }, { dx: 0, dy: -1 }], [{ x: 3, y: 15 }, { dx: 0, dy: 1 }],
    [{ x: 0, y: 7 }, { dx: -1, dy: 0 }], [{ x: 11, y: 7 }, { dx: 1, dy: 0 }],
    [{ x: 4, y: 6 }, null], [{ x: 11, y: 0 }, null], [{ x: 3, y: 7 }, null],
  ] as const)('cardinal far tap %j gives only one step', (p, expected) => expect(tapDirection({ x: 3, y: 7 }, p)).toEqual(expected));
  it('diagonal swipes are ignored instead of guessing a direction', () => {
    expect(swipeDirection(60, 60)).toBeNull(); expect(swipeDirection(10, 2)).toBeNull();
    expect(swipeDirection(-50, 10)).toEqual({ dx: -1, dy: 0 });
  });
  it.each([[306, 290], [364, 400], [500, 190], [390, 600], [530, 850]])('Fit shows the full sight range in a %s × %s viewport', (w, h) => {
    for (const mouse of [{ x: 2, y: 14 }, { x: 6, y: 8 }, { x: 9, y: 2 }]) {
      const v = boardLayout(w, h, LEVELS[0], mouse);
      expect(v.cols).toBeGreaterThanOrEqual(7); expect(v.rows).toBeGreaterThanOrEqual(7);
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const p = { x: mouse.x + dx, y: mouse.y + dy };
        if (p.x < 0 || p.y < 0 || p.x >= 12 || p.y >= 16) continue;
        expect(p.x).toBeGreaterThanOrEqual(v.cameraX); expect(p.x).toBeLessThan(v.cameraX + v.cols);
        expect(p.y).toBeGreaterThanOrEqual(v.cameraY); expect(p.y).toBeLessThan(v.cameraY + v.rows);
      }
    }
  });
  it('round-trips hit tests at every zoom and rejects margins', () => {
    for (const zoom of [.4, .6, 1, 1.5, 2.5]) {
      const v = boardLayout(390, 400, LEVELS[0], { x: 6, y: 8 }, zoom);
      for (let y = 0; y < v.rows; y++) for (let x = 0; x < v.cols; x++) {
        expect(boardPoint(v, v.left + (x + .5) * v.tile, v.top + (y + .5) * v.tile)).toEqual({ x: v.cameraX + x, y: v.cameraY + y });
      }
      expect(boardPoint(v, v.left - 1, v.top)).toBeNull();
    }
  });
  it('bounds zoom and never changes game sight or exploration', () => {
    expect(clampZoom(NaN)).toBe(1); expect(clampZoom(100)).toBe(2.5); expect(clampZoom(0)).toBe(.4);
    const s = newGame(), before = structuredClone(s), sight = [...visibleTiles(s)];
    boardLayout(390, 400, LEVELS[0], s.mouse, .4); boardLayout(390, 400, LEVELS[0], s.mouse, 2.5);
    expect(s).toEqual(before); expect([...visibleTiles(s)]).toEqual(sight);
  });
});
describe('multi-touch lifecycle', () => {
  it('single tap and swipe finish exactly once', () => {
    const g = new MapGesture(); g.down(1, { x: 100, y: 100 }, 1);
    expect(g.up(1, { x: 100, y: 101 })).toEqual({ type: 'tap', point: { x: 100, y: 101 } });
    expect(g.up(1, { x: 100, y: 101 })).toBeNull();
    g.down(1, { x: 100, y: 100 }, 1);
    expect(g.up(1, { x: 100, y: 40 })).toEqual({ type: 'swipe', dx: 0, dy: -1 });
  });
  it('pinches in both directions and suppresses both release movements', () => {
    const g = new MapGesture();
    g.down(1, { x: 100, y: 100 }, 1); g.down(2, { x: 200, y: 100 }, 1);
    expect(g.move(2, { x: 250, y: 100 })).toBe(1.5);
    expect(g.move(2, { x: 150, y: 100 })).toBe(.5);
    expect(g.up(2, { x: 150, y: 100 })).toBeNull();
    g.move(1, { x: 100, y: 40 });
    expect(g.up(1, { x: 100, y: 40 })).toBeNull();
    expect(g.active).toBe(false);
  });
  it('a third finger, cancellation, or focus loss cannot become a stray move', () => {
    const g = new MapGesture();
    g.down(1, { x: 100, y: 100 }, 1); g.down(2, { x: 200, y: 100 }, 1); g.down(3, { x: 150, y: 200 }, 1);
    expect(g.move(3, { x: 150, y: 250 })).toBeNull();
    g.cancel(2); g.up(3, { x: 100, y: 200 });
    expect(g.up(1, { x: 100, y: 30 })).toBeNull();
    g.down(9, { x: 0, y: 0 }, 1); g.clear();
    expect(g.up(9, { x: 0, y: 80 })).toBeNull();
  });
});
function hunting(): GameState {
  const s = newGame(); s.mouse = { x: 7, y: 4 };
  s.snakes[0].lastSeen = { ...s.mouse }; s.snakes[0].searchTurns = 4; s.snakes[0].alert = true;
  s.seen = [...visibleTiles(s)]; return s;
}
describe('honest snake telegraphs', () => {
  it('commits the red arrow even when the mouse moves somewhere else', () => {
    const s = hunting(), plan = planSnakes(s)[0];
    expect(plan.to).toEqual({ x: 7, y: 4 });
    const next = act(s, { type: 'move', dx: -1, dy: 0 }).state;
    expect(next.status).toBe('playing'); expect({ x: next.snakes[0].x, y: next.snakes[0].y }).toEqual(plan.to);
    expect(next.mouse).toEqual({ x: 6, y: 4 });
  });
  it('rests every fourth accepted turn but still observes the mouse', () => {
    let s = hunting(); s.turn = 3;
    expect(planSnakes(s)[0]).toMatchObject({ resting: true, to: null, seesMouse: true });
    const before = { x: s.snakes[0].x, y: s.snakes[0].y };
    s = act(s, { type: 'wait' }).state;
    expect({ x: s.snakes[0].x, y: s.snakes[0].y }).toEqual(before);
    expect(s.snakes[0].alert).toBe(true); expect(planSnakes(s)[0].resting).toBe(false);
    let safe = newGame();
    for (let turn = 1; turn <= 16; turn++) {
      const plan = planSnakes(safe)[0];
      expect(plan.resting).toBe(turn % 4 === 0);
      if (plan.resting) expect(plan.to).toBeNull();
      safe = act(safe, { type: 'wait' }).state;
    }
  });
  it('shows lost sight immediately at a rock corner and suppresses its visible arrow', () => {
    const s = hunting(); s.turn = 3; s.mouse = { x: 3, y: 1 };
    Object.assign(s.snakes[0], { x: 3, y: 2, lastSeen: { ...s.mouse } });
    expect(snakeSeesMouse(s, s.snakes[0])).toBe(true);
    const next = act(s, { type: 'move', dx: 1, dy: 0 }).state;
    expect(next.status).toBe('playing'); expect(next.snakes[0].alert).toBe(false);
    expect(planSnakes(next)[0].seesMouse).toBe(false);
    expect(next.snakes[0].lastSeen).not.toBeNull(); // still searching, not tracking current position
  });
  it('cannot pretend not to see a mouse that its current ! indicator exposes', () => {
    const s = hunting(); s.mouse = { x: 7, y: 5 }; s.snakes[0].lastSeen = null;
    expect(planSnakes(s)[0]).toMatchObject({ seesMouse: true, spotting: true, to: null });
    expect(act(s, { type: 'hide' }).state.snakes[0].alert).toBe(true);
  });
  it('derives a reproducible plan from existing v1 saves without extra saved fields', () => {
    const s = hunting(), old = JSON.stringify(s), before = structuredClone(s);
    expect(decodeSave(old)).toEqual(s);
    expect(planSnakes(decodeSave(old)!)).toEqual(planSnakes(s)); expect(s).toEqual(before);
  });
  it('all executable plans match the real turn across 4,000 varied actions', () => {
    let s = newGame(), n = 173;
    const actions: Action[] = [{ type: 'move', dx: 0, dy: -1 }, { type: 'move', dx: 1, dy: 0 }, { type: 'move', dx: -1, dy: 0 }, { type: 'move', dx: 0, dy: 1 }, { type: 'hide' }, { type: 'wait' }];
    for (let i = 0; i < 4000; i++) {
      if (s.status === 'caught') s = act(s, { type: 'retry' }).state;
      if (s.status === 'between') s = act(s, { type: 'continue' }).state;
      if (s.status === 'won') s = newGame();
      const plans = planSnakes(s);
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      const result = act(s, actions[n % actions.length]);
      s = result.state;
      if (result.accepted && s.status === 'playing') {
        for (const plan of plans) {
          const snake = s.snakes.find(snake => snake.id === plan.id)!;
          expect(key(snake)).toBe(key(plan.to ?? plan.from));
          expect(snake.alert).toBe(snakeSeesMouse(s, snake));
        }
      }
      expect(decodeSave(JSON.stringify(s))).toEqual(s);
    }
  }, 15000);
});
