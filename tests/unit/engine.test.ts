import { describe, expect, it } from 'vitest';
import { act, canHide, distance, key, levelOf, lineOfSight, nearbyThreat, newGame, passable, pathStep, same, tallyScore, tileAt, totalScore, visibleTiles } from '../../src/game/engine';
import { LEVELS } from '../../src/game/levels';
import { decodeSave } from '../../src/game/storage';
import type { Action, GameState, Point } from '../../src/game/types';

const north: Action = { type: 'move', dx: 0, dy: -1 };
function at(p: Point): GameState {
  const s = newGame(); s.mouse = p; s.seen = [...visibleTiles(s)]; return s;
}
function finishLevel(initial: GameState): GameState {
  let s = initial;
  for (let i = 0; i < 14; i++) {
    expect(s.status).toBe('playing');
    const r = act(s, north); expect(r.accepted).toBe(true); s = r.state;
  }
  return s;
}
describe('maps', () => {
  it.each(LEVELS)('$name is a connected 12 × 16 map with reachable food and exits', level => {
    expect(level.width).toBe(12); expect(level.height).toBe(16);
    const visited = new Set<string>([key(level.start)]), queue = [level.start];
    for (let i = 0; i < queue.length; i++) {
      const p = queue[i];
      for (const q of [{ x: p.x + 1, y: p.y }, { x: p.x - 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x, y: p.y - 1 }]) {
        if (passable(level, q) && !visited.has(key(q))) { visited.add(key(q)); queue.push(q); }
      }
    }
    for (const item of [...level.food, ...level.exits, ...level.beetles, ...level.snakes.map(s => s.start)]) expect(visited.has(key(item))).toBe(true);
    for (let y = 0; y < level.height; y++) for (let x = 0; x < level.width; x++) if (passable(level, { x, y })) expect(visited.has(key({ x, y }))).toBe(true);
    expect(new Set(level.food.map(f => f.id)).size).toBe(level.food.length);
  });
  it('has two exits on the middle trail', () => expect(LEVELS[1].exits).toHaveLength(2));
  it('finds paths around rocks and respects blocked tiles', () => {
    const l = LEVELS[0];
    expect(pathStep(l, l.start, l.exits[0])).toEqual({ x: 2, y: 13 });
    expect(pathStep(l, l.start, l.exits[0], new Set(['2,13']))).not.toEqual({ x: 2, y: 13 });
    expect(pathStep(l, l.start, l.start)).toBeNull();
  });
});
describe('turns and scoring', () => {
  it('starts one fresh mouse with no points', () => {
    const s = newGame(); expect(s.mouse).toEqual({ x: 2, y: 14 }); expect(totalScore(s)).toBe(0); expect(s.status).toBe('playing');
    expect(decodeSave(JSON.stringify(s))).toEqual(s);
  });
  it('moves exactly one cardinal square and does not mutate its input', () => {
    const s = newGame(), copy = structuredClone(s), result = act(s, north);
    expect(result.accepted).toBe(true); expect(result.state.mouse).toEqual({ x: 2, y: 13 }); expect(result.state.turn).toBe(1); expect(s).toEqual(copy);
  });
  it.each([{ dx: 0, dy: 0 }, { dx: 1, dy: 1 }, { dx: 2, dy: 0 }, { dx: .5, dy: 0 }, { dx: NaN, dy: 0 }, { dx: Infinity, dy: 0 }, { dx: 0, dy: 1 }])('rejects invalid or blocked movement %j without advancing time', move => {
    const s = newGame(), result = act(s, { type: 'move', ...move }); expect(result.accepted).toBe(false); expect(result.state).toBe(s);
  });
  it('collects seeds once, without respawning them on revisit', () => {
    let s = at({ x: 2, y: 13 }); s = act(s, north).state;
    expect(s.levelScore).toBe(5); expect(s.tally.seed).toBe(1);
    s = act(s, { type: 'move', dx: 0, dy: 1 }).state; s = act(s, north).state;
    expect(s.levelScore).toBe(5);
  });
  it('collects a berry for ten points', () => {
    const s = act(at({ x: 5, y: 13 }), { type: 'move', dx: 1, dy: 0 }).state;
    expect(s.tally.berry).toBe(1); expect(s.levelScore).toBe(10);
  });
  it('catches moving prey by stepping into its square before it moves', () => {
    const s = newGame(); s.beetles[0].x = 3; s.beetles[0].y = 14;
    const next = act(s, { type: 'move', dx: 1, dy: 0 }).state;
    expect(next.tally.beetle).toBe(1); expect(next.levelScore).toBe(25); expect(next.beetles).toHaveLength(s.beetles.length - 1);
  });
  it('beetles pause on alternate turns', () => {
    let s = act(newGame(), { type: 'wait' }).state;
    const positions = structuredClone(s.beetles);
    s = act(s, { type: 'wait' }).state; expect(s.beetles).toEqual(positions);
  });
  it('waiting consumes a turn but earns no points', () => {
    const s = act(newGame(), { type: 'wait' }).state;
    expect(s.turn).toBe(1); expect(totalScore(s)).toBe(0);
  });
});
describe('sight and cover', () => {
  it('limits visibility and remembers old terrain', () => {
    let s = newGame(); const initial = [...visibleTiles(s)];
    expect(visibleTiles(s).has('2,14')).toBe(true); expect(visibleTiles(s).has('2,10')).toBe(false);
    for (let i = 0; i < 5; i++) s = act(s, north).state;
    expect(visibleTiles(s).has('2,14')).toBe(false);
    for (const k of initial) expect(s.seen).toContain(k);
  });
  it('rocks obscure tiles behind them, including diagonal corner peeks', () => {
    const l = LEVELS[0];
    expect(lineOfSight(l, { x: 3, y: 2 }, { x: 4, y: 2 })).toBe(true);
    expect(lineOfSight(l, { x: 3, y: 2 }, { x: 6, y: 2 })).toBe(false);
    expect(lineOfSight(l, { x: 3, y: 2 }, { x: 4, y: 1 })).toBe(false);
  });
  it('only hides in grass; waiting preserves cover and moving breaks it', () => {
    const initial = newGame(); expect(canHide(initial)).toBe(false); expect(act(initial, { type: 'hide' }).accepted).toBe(false);
    let s = act(initial, north).state; expect(canHide(s)).toBe(true);
    s = act(s, { type: 'hide' }).state; expect(s.hidden).toBe(true);
    s = act(s, { type: 'wait' }).state; expect(s.hidden).toBe(true);
    s = act(s, north).state; expect(s.hidden).toBe(false);
  });
  it('provides an unseen-threat warning before contact', () => {
    const s = newGame(); s.snakes[0].x = 6; s.snakes[0].y = 14;
    expect(nearbyThreat(s)).toBe(true); expect(visibleTiles(s).has(key(s.snakes[0]))).toBe(false);
  });
});
describe('predators', () => {
  it('pauses to alert on first detecting the mouse', () => {
    const s = at({ x: 7, y: 4 }), old = { ...s.snakes[0] };
    const next = act(s, { type: 'wait' }).state;
    expect(next.status).toBe('playing'); expect(next.snakes[0].alert).toBe(true);
    expect(next.snakes[0].x).toBe(old.x); expect(next.snakes[0].y).toBe(old.y);
  });
  it('catches a stationary mouse on the next ordinary movement turn after spotting', () => {
    let s = act(act(at({ x: 7, y: 4 }), { type: 'wait' }).state, { type: 'wait' }).state;
    expect(s.status).toBe('playing');s=act(s,{type:'wait'}).state;
    expect(s.status).toBe('caught');
  });
  it('moving onto a snake is not a way to eat it', () => {
    const s = act(at({ x: 7, y: 4 }), { type: 'move', dx: 1, dy: 0 }).state;
    expect(s.status).toBe('caught'); expect(s.levelScore).toBe(0);
  });
  it('hiding before being seen avoids detection', () => {
    const s = at({ x: 7, y: 5 }); s.hidden = true; // already concealed before the neighboring snake can observe it
    const next = act(s, { type: 'hide' }).state;
    expect(next.hidden).toBe(true); expect(next.snakes[0].alert).toBe(false); expect(next.snakes[0].lastSeen).toBeNull();
  });
  it('a snake remembers the exact grass square it saw you enter', () => {
    const s = at({ x: 7, y: 5 }); s.snakes[0].x = 8; s.snakes[0].y = 5; s.snakes[0].lastSeen = { ...s.mouse }; s.snakes[0].searchTurns = 4;
    expect(act(s, { type: 'hide' }).state.status).toBe('caught');
  });
  it('forgets a last-seen location after searching it', () => {
    const s = newGame(); s.snakes[0].lastSeen = { x: 9, y: 4 }; s.snakes[0].searchTurns = 1;
    const next = act(s, { type: 'wait' }).state;
    expect(next.snakes[0].lastSeen).toBeNull(); expect(next.snakes[0].alert).toBe(false);
  });
});
describe('level sequence and replay', () => {
  it('allows a zero-food exit, with no nest at intermediate exits', () => {
    let s = at({ x: 2, y: 1 }); s = act(s, north).state;
    expect(s.status).toBe('between'); expect(s.completed[0].score).toBe(0);
    expect(totalScore(s)).toBe(0);
    s = act(s, { type: 'continue' }).state;
    expect(s.levelIndex).toBe(1); expect(s.status).toBe('playing'); expect(s.turn).toBe(0);
  });
  it('has a safe, real playable route through all three levels to the nest', () => {
    let s = newGame();
    for (let i = 0; i < LEVELS.length; i++) {
      s = finishLevel(s);
      expect(s.status).toBe(i === LEVELS.length - 1 ? 'won' : 'between');
      expect(s.completed).toHaveLength(i + 1);
      expect(decodeSave(JSON.stringify(s))).toEqual(s);
      expect(totalScore(s)).toBe(s.completed.reduce((sum, r) => sum + r.score, 0));
      if (s.status === 'between') s = act(s, { type: 'continue' }).state;
    }
    expect(s.status).toBe('won'); expect(totalScore(s)).toBeGreaterThanOrEqual(60);
    expect(act(s, { type: 'continue' }).accepted).toBe(false);
    expect(act(s, north).accepted).toBe(false);
  });
  it('a berry detour earns more than the direct route and can still finish safely', () => {
    let s = newGame();
    const route: Action[] = [
      ...Array.from({ length: 4 }, () => ({ type: 'move', dx: 1, dy: 0 } as const)), north,
      ...Array.from({ length: 4 }, () => ({ type: 'move', dx: -1, dy: 0 } as const)),
      ...Array.from({ length: 13 }, () => north),
    ];
    for (const action of route) {
      expect(s.status).toBe('playing'); s = act(s, action).state;
      expect(decodeSave(JSON.stringify(s))).toEqual(s);
    }
    expect(s.status).toBe('between'); expect(s.completed[0].score).toBeGreaterThan(20);
    expect(s.completed[0].food.berry).toBeGreaterThan(0);
  });
  it('the alternate middle-trail exit advances the same sequence without duplicating points', () => {
    let s = act(finishLevel(newGame()), { type: 'continue' }).state;
    s.mouse = { x: 9, y: 1 }; s.seen = [...new Set([...s.seen, ...visibleTiles(s)])];
    s = act(s, north).state;
    expect(s.status).toBe('between'); expect(s.completed).toHaveLength(2); expect(totalScore(s)).toBe(20);
    expect(decodeSave(JSON.stringify(s))).toEqual(s);
    s = act(s, { type: 'continue' }).state;
    expect(s.levelIndex).toBe(2); expect(totalScore(s)).toBe(20);
  });
  it('retries reset only the current trail, without farming failed-attempt points', () => {
    let s = act(finishLevel(newGame()), { type: 'continue' }).state;
    const banked = totalScore(s);
    s = act(act(s, north).state, north).state;
    expect(s.levelScore).toBe(5);
    s.status = 'caught';
    const fresh = act(s, { type: 'retry' }).state;
    expect(fresh.levelIndex).toBe(1); expect(fresh.levelScore).toBe(0);
    expect(totalScore(fresh)).toBe(banked); expect(fresh.completed).toEqual(s.completed);
    expect(fresh.retries).toBe(1); expect(fresh.food).toEqual(LEVELS[1].food); expect(fresh.turn).toBe(0);
  });
  it('rejects retry and continue during active play', () => {
    expect(act(newGame(), { type: 'retry' }).accepted).toBe(false);
    expect(act(newGame(), { type: 'continue' }).accepted).toBe(false);
  });
});
describe('deterministic simulation invariants', () => {
  it('survives 12,000 varied actions with round-trippable saves, legal occupants and exact accounting', () => {
    let seed = 324_182;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const actions: Action[] = [north, { type: 'move', dx: 1, dy: 0 }, { type: 'move', dx: -1, dy: 0 }, { type: 'move', dx: 0, dy: 1 }, { type: 'hide' }, { type: 'wait' }];
    let s = newGame();
    for (let i = 0; i < 12_000; i++) {
      if (i % 400 === 0) {
        s = newGame();
        for (let l = 0; l < (i / 400) % 3; l++) s = act(finishLevel(s), { type: 'continue' }).state;
      }
      const action = s.status === 'caught' ? { type: 'retry' } as const : s.status === 'between' ? { type: 'continue' } as const : actions[Math.floor(random() * actions.length)];
      const before = structuredClone(s), result = act(s, action);
      expect(act(before, action)).toEqual(result);
      s = result.state;
      if (s.status === 'won') s = newGame();
      const level = levelOf(s);
      expect(passable(level, s.mouse)).toBe(true);
      expect(s.levelScore).toBe(tallyScore(s.tally));
      for (const creature of [...s.snakes, ...s.beetles]) expect(passable(level, creature)).toBe(true);
      expect(new Set([...s.snakes, ...s.beetles].map(key)).size).toBe(s.snakes.length + s.beetles.length);
      expect(decodeSave(JSON.stringify(s)), 'invalid save at simulation step ' + i).toEqual(s);
      if (result.accepted && action.type === 'move' && before.status === 'playing') expect(distance(before.mouse, result.state.mouse)).toBe(1);
      if (s.status === 'playing') expect(s.snakes.some(snake => same(snake, s.mouse))).toBe(false);
      expect(s.hidden && tileAt(level, s.mouse) !== 'grass').toBe(false);
    }
  }, 30000);
});
