import { describe, expect, it } from 'vitest';
import { act, distance, key, levelOf, newGame, pathStep, planPrey, same } from '../../src/game/engine';
import { decodeSave } from '../../src/game/storage';
import type { GameState, Point } from '../../src/game/types';

const wait = { type: 'wait' } as const;
function isolated(levelIndex = 0): GameState {
  const s = newGame('snake'); s.levelIndex = levelIndex;
  const level = levelOf(s);
  s.prey = [structuredClone(level.prey!.find(p => p.kind === 'mouse')!)]; s.snakes = []; s.food = [];
  // Isolate wandering: no other animals, and a hidden observer on an excluded exit cannot be caught.
  s.mouse = { ...level.exits[0] }; s.hidden = true;
  return s;
}
function routeLength(s: GameState, from: Point, target: Point): number {
  let p = from, steps = 0;
  while (!same(p, target) && steps <= 100) { p = pathStep(levelOf(s), p, target)!; expect(p).not.toBeNull(); steps++; }
  return steps;
}

describe('persistent mouse roaming', () => {
  it('chooses a reachable 4–8-step destination, persists it and never mutates during preview', () => {
    let s = isolated();
    const before = structuredClone(s), plan = planPrey(s)[0], target = plan.roamTarget!;
    expect(routeLength(s, s.prey![0], target)).toBeGreaterThanOrEqual(4);
    expect(routeLength(s, s.prey![0], target)).toBeLessThanOrEqual(8);
    expect(planPrey(s)).toEqual([plan]); expect(s).toEqual(before);
    for (let i = 0; i < 3; i++) {
      const advertised = planPrey(s)[0]; expect(advertised.roamTarget).toEqual(target);
      s = act(s, wait).state;
      expect(s.prey![0]).toMatchObject(advertised.to!);
      expect(s.prey![0].roamTarget).toEqual(target); expect(s.prey![0].roamRecent).toHaveLength(i + 1);
    }
  });
  it.each([0, 1, 2])('covers broad ground on trail %i instead of repeating 2×2 loops', level => {
    let s = isolated(level); const visits = [key(s.prey![0])];
    for (let i = 0; i < 120; i++) {
      const from = s.prey![0], plan = planPrey(s)[0];
      expect(plan.seesPlayer).toBe(false); expect(plan.resting).toBe(false);
      expect(plan.to).not.toBeNull(); expect(distance(from, plan.to!)).toBe(1);
      s = act(s, wait).state; expect(s.prey![0]).toMatchObject(plan.to!);
      visits.push(key(s.prey![0]));
      expect(s.prey![0].roamRecent!.length).toBeLessThanOrEqual(12);
      if (visits.length >= 12) expect(new Set(visits.slice(-12)).size).toBeGreaterThan(4);
    }
    expect(new Set(visits).size).toBeGreaterThan(20);
  });
  it('changes destination after arrival or an obstruction rather than sticking or circling', () => {
    const s = isolated(), target = planPrey(s)[0].roamTarget!;
    s.prey![0].roamTarget = target;
    s.snakes = [{ ...newGame('snake').snakes[0], ...target }];
    const blocked = planPrey(s, [])[0];
    expect(blocked.to).not.toBeNull(); expect(blocked.roamTarget).not.toEqual(target);
    s.snakes = []; Object.assign(s.prey![0], target);
    const arrived = planPrey(s)[0];
    expect(arrived.roamTarget).not.toEqual(target); expect(arrived.to).not.toBeNull();
  });
  it('prefers a destination not in its recent trail and never tracks a hidden player', () => {
    const s = isolated(), old = planPrey(s)[0].roamTarget!;
    s.prey![0].roamRecent = [old];
    const fresh = planPrey(s);
    expect(fresh[0].roamTarget).not.toEqual(old);
    s.mouse = { x: 4, y: 17 };
    expect(planPrey(s)).toEqual(fresh);
  });
  it('abandons its roaming destination to flee at the same speed and sight range', () => {
    const s = newGame('snake'), mouse = s.prey![0];
    Object.assign(mouse, { x: 2, y: 16, roamTarget: { x: 3, y: 17 } });
    const plan = planPrey(s).find(p => p.id === mouse.id)!;
    expect(plan.seesPlayer).toBe(true); expect(plan.roamTarget).toBeNull();
    expect(distance(plan.to!, s.mouse)).toBeGreaterThan(distance(mouse, s.mouse));
    expect(distance(plan.to!, mouse)).toBe(1);
    expect(act(s, wait).state.prey![0].roamTarget).toBeNull();
  });
  it('restores exact routes and previews from saves, including old saves without roaming fields', () => {
    const old = newGame('snake'); expect(decodeSave(JSON.stringify(old))).toEqual(old);
    const s = act(old, wait).state, restored = decodeSave(JSON.stringify(s))!;
    expect(restored).toEqual(s);
    expect(s.prey!.some(p => p.kind === 'mouse' && p.roamTarget && p.roamRecent?.length)).toBe(true);
    expect(planPrey(restored)).toEqual(planPrey(s));
    expect(act(restored, wait)).toEqual(act(s, wait));
  });
  it.each([
    { roamTarget: {} }, { roamTarget: { x: 0, y: 0 } }, { roamTarget: { x: 2, y: 0 } },
    { roamTarget: { x: 2.5, y: 16 } }, { roamTarget: { x: 100, y: 100 } },
    { roamRecent: null }, { roamRecent: 'bad' }, { roamRecent: [{}] },
    { roamRecent: [{ x: 2, y: 0 }] }, { roamRecent: Array.from({ length: 13 }, () => ({ x: 4, y: 16 })) },
  ])('rejects malformed or oversized roaming save data: %j', patch => {
    const s = newGame('snake'); Object.assign(s.prey![0], patch);
    expect(decodeSave(JSON.stringify(s))).toBeNull();
  });
  it('does not accept mouse-only roaming fields on lizards', () => {
    const s = newGame('snake'); s.prey!.find(p => p.kind === 'lizard')!.roamTarget = null;
    expect(decodeSave(JSON.stringify(s))).toBeNull();
  });
});
