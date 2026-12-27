import { describe, expect, it } from 'vitest';
import { act, canPounce, FOOD_KINDS, isSnake, key, levelOf, levelsFor, lineOfSight, neighbors, newGame, passable, planPrey, planSnakes, pouncePath, pounceTargets, preySeesPlayer, same, snakeSeesMouse, tallyScore, totalScore, visibleTiles } from '../../src/game/engine';
import { SNAKE_LEVELS } from '../../src/game/snake-levels';
import { BEST_KEY, bestKey, decodeSave, loadBest, recordBest } from '../../src/game/storage';
import { soundForAction } from '../../src/sounds';
import { CREATURE_SCALE } from '../../src/render';
import type { Action, GameState } from '../../src/game/types';
const wait = { type: 'wait' } as const, north = { type: 'move', dx: 0, dy: -1 } as const;
function charged(): GameState { return act(act(newGame('snake'), wait).state, wait).state; }
function preyAt(s: GameState, x: number, y: number, kind: 'mouse' | 'lizard' = 'mouse'): GameState {
  Object.assign(s.prey!.find(p => p.kind === kind)!, { x, y }); return s;
}
function finish(initial: GameState): GameState {
  let s = initial;
  for (let i = 0; i < 18; i++) { expect(s.status).toBe('playing'); s = act(s, north).state; expect(decodeSave(JSON.stringify(s))).toEqual(s); }
  return s;
}
describe('snake maps and species continuity', () => {
  it.each(SNAKE_LEVELS)('$name has a connected larger map and the approved food chain', level => {
    expect([level.width, level.height]).toEqual([14, 20]);
    const visited = new Set([key(level.start)]), queue = [level.start];
    for (let i = 0; i < queue.length; i++) for (const p of neighbors(queue[i])) if (passable(level, p) && !visited.has(key(p))) { visited.add(key(p)); queue.push(p); }
    for (let y = 0; y < level.height; y++) for (let x = 0; x < level.width; x++) if (passable(level, { x, y })) expect(visited.has(key({ x, y }))).toBe(true);
    expect(level.food.every(f => f.kind === 'egg')).toBe(true);
    expect(new Set(level.prey!.map(p => p.kind))).toEqual(new Set(['mouse', 'lizard']));
    expect(level.beetles).toEqual([]); expect(level.snakes.every(s => s.id.includes('raccoon'))).toBe(true);
    for (const p of [...level.food, ...level.prey!, ...level.exits]) expect(visited.has(key(p))).toBe(true);
  });
  it('retains the mouse maps and v1 saves unchanged', () => {
    const old = newGame();
    expect(old.species).toBeUndefined(); expect(levelOf(old).width).toBe(12);
    expect(decodeSave(JSON.stringify(old))).toEqual(old);
    expect(isSnake(newGame('snake'))).toBe(true);
  });
  it('has a safe real-input route through all three larger maps, with the nest only at the end', () => {
    let s = newGame('snake');
    for (let i = 0; i < 3; i++) {
      s = finish(s); expect(s.status).toBe(i === 2 ? 'won' : 'between');
      expect(s.completed).toHaveLength(i + 1); expect(s.species).toBe('snake');
      if (i < 2) { s = act(s, { type: 'continue' }).state; expect(s.stillTurns).toBe(0); }
    }
    expect(decodeSave(JSON.stringify(s))).toEqual(s);
  });
  it('offers zero-food exits and retries only the current trail', () => {
    let s = newGame('snake'); s.mouse = { x: 2, y: 1 }; s.seen = [...visibleTiles(s)];
    s = act(s, north).state; expect(s.status).toBe('between'); expect(totalScore(s)).toBe(0);
    s = act(s, { type: 'continue' }).state; s.status = 'caught';
    const next = act(s, { type: 'retry' }).state;
    expect(next.species).toBe('snake'); expect(next.prey).toEqual(SNAKE_LEVELS[1].prey);
    expect(next.completed).toEqual(s.completed); expect(next.stillTurns).toBe(0);
  });
  it('keeps separate best scores without replacing the existing mouse key', () => {
    const map = new Map<string, string>([[BEST_KEY, '60']]);
    const store = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); }, removeItem: (k: string) => { map.delete(k); } };
    let s = newGame('snake');
    for (let i = 0; i < 3; i++) { s = finish(s); if (i < 2) s = act(s, { type: 'continue' }).state; }
    recordBest(store, s); expect(loadBest(store)).toBe(60);
    expect(map.get(bestKey('snake'))).toBe(String(totalScore(s)));
  });
  it('renders snake-mode prey at a smaller scale, without shrinking the playable mouse', () => {
    expect(CREATURE_SCALE.mousePlayer).toBe(1);
    expect(CREATURE_SCALE.mousePrey).toBeLessThan(CREATURE_SCALE.mousePlayer);
    expect(CREATURE_SCALE.lizardPrey).toBeLessThan(CREATURE_SCALE.snakePlayer);
  });
});
describe('charged pounce', () => {
  it('charges with two consecutive stationary actions, including mixed Hide/Wait', () => {
    let s = newGame('snake'); s.mouse = { x: 3, y: 18 };
    s = act(s, { type: 'hide' }).state; expect(s.stillTurns).toBe(1); expect(canPounce(s)).toBe(false);
    s = act(s, wait).state; expect(canPounce(s)).toBe(true); expect(s.hidden).toBe(true);
    expect(act(s, wait).state.stillTurns).toBe(2);
  });
  it('moves two straight squares in one world turn and consumes charge', () => {
    const s = preyAt(charged(), 2, 16), plans = planPrey(s), copy = structuredClone(s);
    const next = act(s, { type: 'pounce', dx: 0, dy: -2 }).state;
    expect(next.mouse).toEqual({ x: 2, y: 16 }); expect(next.turn).toBe(3);
    expect(next.stillTurns).toBe(0); expect(next.hidden).toBe(false); expect(s).toEqual(copy);
    for (const p of plans) {
      const prey = next.prey!.find(a => a.id === p.id);
      if (prey) expect({ x: prey.x, y: prey.y }).toEqual(p.to ?? p.from);
    }
  });
  it.each([[-1,-1],[1,-1]])('allows a one-square diagonal pounce %j,%j', (dx, dy) => {
    const s = preyAt(charged(), 2 + dx, 18 + dy, 'lizard'), next = act(s, { type: 'pounce', dx, dy });
    expect(next.accepted).toBe(true); expect(next.state.mouse).toEqual({ x: s.mouse.x + dx, y: s.mouse.y + dy });
    expect(next.state.turn).toBe(s.turn + 1);
  });
  it('rejects uncharged, mouse-mode and invalid-length pounces without spending a turn', () => {
    for (const s of [newGame(), newGame('snake'), act(newGame('snake'), wait).state]) expect(act(s, { type: 'pounce', dx: 0, dy: -2 })).toEqual({ accepted: false, state: s });
    for (const [dx, dy] of [[0,0],[1,0],[0,-1],[2,2],[3,0],[NaN,1]]) {
      const s = charged(); expect(act(s, { type: 'pounce', dx, dy })).toEqual({ accepted: false, state: s });
    }
  });
  it('cannot jump through intermediate rocks or cut diagonal corners; rejected pounces keep charge', () => {
    const s = preyAt(charged(), 7, 5); s.mouse = { x: 5, y: 5 }; // rock at 6,5; landing beyond it is open
    expect(passable(levelOf(s), { x: 7, y: 5 })).toBe(true);
    expect(pouncePath(s, 2, 0)).toBeNull();
    preyAt(s, 5, 10); s.mouse = { x: 4, y: 11 }; // rock east, open northeast beyond the corner
    expect(passable(levelOf(s), { x: 5, y: 10 })).toBe(true);
    expect(pouncePath(s, 1, -1)).toBeNull();
    expect(act(s, { type: 'pounce', dx: 1, dy: -1 }).state).toBe(s);
  });
  it('ordinary movement resets charge; blocked ordinary movement does not', () => {
    const s = preyAt(charged(), 2, 16);
    expect(act(s, { type: 'move', dx: 0, dy: 1 }).state).toBe(s);
    expect(act(s, north).state.stillTurns).toBe(0);
    expect(pounceTargets(s).length).toBeGreaterThan(0);
  });
  it('collects food along the path with only a crunch, never a simultaneous step', () => {
    const s = preyAt(charged(), 4, 14); s.mouse = { x: 4, y: 16 }; // egg en route, mouse at landing
    const action = { type: 'pounce', dx: 0, dy: -2 } as const;
    const next = act(s, action).state;
    expect(next.tally.egg).toBe(1); expect(next.tally.mouse).toBe(1); expect(next.mouse).toEqual({ x: 4, y: 14 });
    expect(soundForAction(s, next, action)).toBe('crunch');
  });
  it('cannot tunnel through a raccoon on the intermediate square', () => {
    const s = preyAt(charged(), 2, 16); s.snakes[0].x = 2; s.snakes[0].y = 17;
    const action = { type: 'pounce', dx: 0, dy: -2 } as const;
    const next = act(s, action).state; expect(next.status).toBe('caught'); expect(next.mouse).toEqual({ x: 2, y: 17 });
    expect(soundForAction(s, next, action)).toBeNull();
  });
  it('cannot pounce to an exit; ordinary exit moves still work', () => {
    const s = charged(); s.mouse = { x: 2, y: 2 };
    expect(act(s, { type: 'pounce', dx: 0, dy: -2 })).toEqual({ state: s, accepted: false });
    const next = act(act(s, north).state, north).state;
    expect(next.status).toBe('between'); expect(next.completed[0].turns).toBe(4);
  });
  it('rejects empty landings, including when food exists only along the path', () => {
    const s = charged();
    expect(pounceTargets(s)).toEqual([]);
    for (const [dx, dy] of [[0,-2],[2,0],[-1,-1],[1,-1]])
      expect(act(s, { type: 'pounce', dx, dy })).toEqual({ state: s, accepted: false });
    s.mouse = { x: 4, y: 16 }; // egg in the intermediate square only
    expect(act(s, { type: 'pounce', dx: 0, dy: -2 })).toEqual({ state: s, accepted: false });
    expect(s.stillTurns).toBe(2);
  });
  it('accepts an egg as a landing target', () => {
    const s = charged(); s.mouse = { x: 4, y: 17 };
    expect(pounceTargets(s)).toContainEqual({ x: 4, y: 15 });
    const next = act(s, { type: 'pounce', dx: 0, dy: -2 }).state;
    expect(next.tally.egg).toBe(1); expect(next.mouse).toEqual({ x: 4, y: 15 });
  });
  it('does not mistake a blue predicted prey position for food at the landing', () => {
    const s = preyAt(charged(), 2, 17);
    expect(planPrey(s).find(p => p.id === s.prey![0].id)!.to).toEqual({ x: 2, y: 16 });
    expect(pouncePath(s, 0, -2)).toBeNull();
    const target = preyAt(structuredClone(s), 2, 16);
    expect(pouncePath(target, 0, -2)).not.toBeNull();
  });
  it('removes stale pounce targets when prey flees while retaining earned charge', () => {
    const s = preyAt(charged(), 2, 16);
    expect(pounceTargets(s)).toContainEqual({ x: 2, y: 16 });
    const next = act(s, wait).state;
    expect(next.stillTurns).toBe(2); expect(pounceTargets(next)).not.toContainEqual({ x: 2, y: 16 });
  });
});
describe('prey perception, speed and committed intentions', () => {
  it('uses square sight radii: lizard 1 including diagonals, mouse 2, with rocks and hiding', () => {
    const s = newGame('snake'); s.mouse = { x: 3, y: 17 };
    expect(preySeesPlayer(s, { x: 4, y: 16, kind: 'lizard' })).toBe(true);
    expect(preySeesPlayer(s, { x: 5, y: 15, kind: 'lizard' })).toBe(false);
    expect(preySeesPlayer(s, { x: 5, y: 15, kind: 'mouse' })).toBe(true);
    expect(preySeesPlayer(s, { x: 6, y: 17, kind: 'mouse' })).toBe(false);
    s.hidden = true; expect(preySeesPlayer(s, { x: 4, y: 17, kind: 'mouse' })).toBe(false);
    s.hidden = false; s.mouse = { x: 6, y: 14 };
    expect(lineOfSight(levelOf(s), s.mouse, { x: 8, y: 14 })).toBe(false);
    expect(preySeesPlayer(s, { x: 8, y: 14, kind: 'mouse' })).toBe(false);
  });
  it('lizards rest every third turn while mice have no cadence pause', () => {
    const s = newGame('snake');
    for (let turn = 0; turn < 12; turn++) {
      s.turn = turn;
      for (const p of planPrey(s)) expect(p.resting).toBe(p.kind === 'lizard' && (turn + 1) % 3 === 0);
    }
  });
  it('flees a visible snake, but follows its already-advertised move when the player dodges', () => {
    const s = newGame('snake'); s.mouse = { x: 4, y: 17 };
    const mouse = s.prey!.find(p => p.kind === 'mouse')!; Object.assign(mouse, { x: 4, y: 16 });
    const plan = planPrey(s).find(p => p.id === mouse.id)!; expect(plan.seesPlayer).toBe(true); expect(plan.to).not.toBeNull();
    const next = act(s, { type: 'move', dx: -1, dy: 0 }).state.prey!.find(p => p.id === mouse.id)!;
    expect({ x: next.x, y: next.y }).toEqual(plan.to);
  });
  it.each(['mouse', 'lizard'] as const)('captures a %s for its configured value and plays crunch only', kind => {
    const s = newGame('snake'), prey = s.prey!.find(p => p.kind === kind)!;
    Object.assign(prey, { x: 3, y: 18 });
    const action = { type: 'move', dx: 1, dy: 0 } as const, next = act(s, action).state;
    expect(next.tally[kind]).toBe(1); expect(next.levelScore).toBe(kind === 'mouse' ? 30 : 20);
    expect(soundForAction(s, next, action)).toBe('crunch');
    expect(decodeSave(JSON.stringify(next))).toEqual(next);
  });
  it('a hidden snake can catch a mouse that wanders into its square', () => {
    let s = newGame('snake'); s.mouse = { x: 3, y: 17 }; s.hidden = true;
    const mouse = s.prey!.find(p => p.kind === 'mouse')!; Object.assign(mouse, { x: 4, y: 17 });
    // Find the deterministic wandering phase which leads west, without changing its speed.
    for (let turn = 0; turn < 8; turn++) {
      s.turn = turn;
      if (planPrey(s).some(p => p.id === mouse.id && p.to && same(p.to, s.mouse))) break;
    }
    expect(planPrey(s).find(p => p.id === mouse.id)!.seesPlayer).toBe(false);
    const next = act(s, wait).state;
    expect(next.tally.mouse).toBe(1); expect(next.hidden).toBe(true);
    expect(next.prey!.some(p => p.id === mouse.id)).toBe(false);
    expect(soundForAction(s, next, wait)).toBe('crunch');
  });
  it('also commits wandering beetle moves in mouse mode', () => {
    const s = newGame(), plans = planPrey(s);
    expect(plans.some(p => !p.seesPlayer && p.to)).toBe(true);
    const next = act(s, north).state;
    for (const p of plans) expect(next.beetles.find(b => b.id === p.id)).toMatchObject(p.to ?? p.from);
  });
});
describe('raccoon foraging and memory', () => {
  it('patrols purposefully, even without seeing the player, and rests every fourth turn', () => {
    const s = newGame('snake'); expect(planSnakes(s)[0].seesMouse).toBe(false); expect(planSnakes(s)[0].to).not.toBeNull();
    s.turn = 3; expect(planSnakes(s)[0].resting).toBe(true); expect(planSnakes(s)[0].to).toBeNull();
  });
  it('investigates a nearby pickup but does not see through hiding', () => {
    const s = newGame('snake'); s.mouse = { x: 3, y: 16 }; s.hidden = true;
    Object.assign(s.snakes[0], { x: 5, y: 15 });
    // A mouse walks into cover; the noise informs the next turn, not the already committed step.
    Object.assign(s.prey![0], { x: 4, y: 16 });
    for (let turn = 0; turn < 8; turn++) { s.turn = turn; if (planPrey(s).some(p => p.to && same(p.to, s.mouse))) break; }
    const next = act(s, wait).state;
    expect(next.tally.mouse).toBe(1); expect(next.snakes[0].lastHeard).toEqual(s.mouse);
    expect(snakeSeesMouse(next, next.snakes[0])).toBe(false);
    expect(planSnakes(next)[0].target).toEqual(s.mouse);
  });
  it('searches a remembered position, not the hidden current position, then forgets', () => {
    let s = newGame('snake'); s.hidden = true; s.mouse = { x: 3, y: 18 };
    const r = s.snakes[0]; r.lastSeen = { x: r.x, y: r.y }; r.searchTurns = 2;
    expect(planSnakes(s)[0].target).toEqual(r.lastSeen); expect(snakeSeesMouse(s, r)).toBe(false);
    s = act(s, wait).state; expect(s.snakes[0].searchTurns).toBe(1);
    s = act(s, wait).state; expect(s.snakes[0].lastSeen).toBeNull();
  });
});
describe('snake save validation and simulation', () => {
  it.each([
    { species: 'fox' }, { stillTurns: 3 }, { stillTurns: -1 }, { stillTurns: 1.5 }, { stillTurns: null },
    { prey: [] }, { prey: [{}] }, { seen: ['14,0'] },
  ])('rejects forged snake data %j', patch => expect(decodeSave(JSON.stringify({ ...newGame('snake'), ...patch }))).toBeNull());
  it.each(['berry', 'egg', 'mouse'] as const)('rejects null %s tallies rather than treating them as zero', kind => {
    const s = newGame('snake');
    expect(decodeSave(JSON.stringify({ ...s, tally: { ...s.tally, [kind]: null } }))).toBeNull();
  });
  it('rejects changed prey species, duplicates and forged receipts/tallies', () => {
    const s = newGame('snake'); s.prey![0].kind = 'lizard'; expect(decodeSave(JSON.stringify(s))).toBeNull();
    const b = newGame('snake'); b.prey![1] = b.prey![0]; expect(decodeSave(JSON.stringify(b))).toBeNull();
    const c = newGame('snake'); c.tally.egg = 1; c.levelScore = 10; expect(decodeSave(JSON.stringify(c))).toBeNull();
  });
  it('survives 8,000 mixed actions with exact previews, occupancy, accounting and save round trips', () => {
    let seed = 87323, s = newGame('snake');
    const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed; };
    const actions: Action[] = [north, { type: 'move', dx: 1, dy: 0 }, { type: 'move', dx: -1, dy: 0 }, { type: 'move', dx: 0, dy: 1 }, wait, { type: 'hide' },
      { type: 'pounce', dx: 0, dy: -2 }, { type: 'pounce', dx: 2, dy: 0 }, { type: 'pounce', dx: -2, dy: 0 }, { type: 'pounce', dx: 0, dy: 2 },
      { type: 'pounce', dx: 1, dy: -1 }, { type: 'pounce', dx: -1, dy: -1 }, { type: 'pounce', dx: 1, dy: 1 }, { type: 'pounce', dx: -1, dy: 1 }];
    for (let i = 0; i < 8000; i++) {
      if (i % 500 === 0) { s = newGame('snake'); for (let n = 0; n < (i / 500) % levelsFor('snake').length; n++) s = act(finish(s), { type: 'continue' }).state; }
      if (s.status === 'won') s = newGame('snake');
      const action: Action = s.status === 'caught' ? { type: 'retry' } : s.status === 'between' ? { type: 'continue' } : actions[rand() % actions.length];
      const before = structuredClone(s), predators = planSnakes(s), prey = planPrey(s, predators), next = act(s, action);
      expect(act(before, action)).toEqual(next); expect(s).toEqual(before);
      s = next.state;
      expect(decodeSave(JSON.stringify(s)), 'invalid snake save at step ' + i).toEqual(s);
      expect(s.levelScore).toBe(tallyScore(s.tally));
      expect(FOOD_KINDS.every(k => (s.tally[k] ?? 0) >= 0)).toBe(true);
      const animals = [...s.snakes, ...s.prey!];
      expect(new Set(animals.map(key)).size).toBe(animals.length);
      for (const p of [...animals, s.mouse]) expect(passable(levelOf(s), p)).toBe(true);
      if (next.accepted && before.status === 'playing' && s.status === 'playing') {
        for (const p of [...predators, ...prey]) {
          const a = animals.find(a => a.id === p.id); if (a) expect({ x: a.x, y: a.y }).toEqual(p.to ?? p.from);
        }
      }
    }
  }, 30000);
});
