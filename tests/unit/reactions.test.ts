import { describe, expect, it } from 'vitest';
import { act, key, newGame, planPrey, planSnakes, preySeesPlayer, same, snakeSeesMouse } from '../../src/game/engine';
import { decodeSave } from '../../src/game/storage';
import { soundForAction } from '../../src/sounds';

const wait = { type: 'wait' } as const;
describe('prey stop instead of stepping into the player', () => {
  it.each(['mouse', 'lizard'] as const)('%s cancels only the blocked step, with no food or crunch', kind => {
    const s = newGame('snake'); s.mouse = { x: 3, y: 17 }; s.hidden = true;
    const p = s.prey!.find(p => p.kind === kind)!;
    Object.assign(p, { x: 4, y: 16 });
    if (kind === 'mouse') { p.roamTarget = { x: 4, y: 18 }; p.roamRecent = [{ x: 5, y: 16 }]; }
    const before = structuredClone(s), plan = planPrey(s).find(a => a.id === p.id)!;
    expect(plan.to).toEqual({ x: 4, y: 17 });
    const action = { type: 'move', dx: 1, dy: 0 } as const, next = act(s, action).state;
    expect(next.mouse).toEqual(plan.to); expect(next.prey!.find(a => a.id === p.id)).toMatchObject({ x: 4, y: 16 });
    expect(next.tally[kind]).toBe(0); expect(soundForAction(s, next, action)).toBe('footstep');
    expect(next.prey!.find(a => a.id === p.id)!.roamRecent).toEqual(p.roamRecent);
    expect(s).toEqual(before); expect(decodeSave(JSON.stringify(next))).toEqual(next);
    expect(planPrey(next).find(a => a.id === p.id)!.to).not.toEqual(next.mouse);
  });
  it('beetles never detect even an exposed adjacent player', () => {
    const s = newGame(); s.mouse = { x: 3, y: 13 };
    for (const hidden of [false, true]) {
      s.hidden = hidden;
      for (const p of [{ x: 4, y: 13 }, { x: 3, y: 12 }, { x: 4, y: 12 }])
        expect(preySeesPlayer(s, { ...p, kind: 'beetle' })).toBe(false);
    }
  });
  it('beetles wander without fleeing, even toward an exposed player; hiding does not change their plan', () => {
    const s = newGame(); s.mouse = { x: 3, y: 13 }; s.turn = 2;
    Object.assign(s.beetles[0], { x: 4, y: 12 });
    const plan = planPrey(s)[0];
    expect(plan).toMatchObject({ seesPlayer: false, to: { x: 3, y: 12 } });
    expect(act(s, wait).state.beetles[0]).toMatchObject({ x: 3, y: 12 });
    s.hidden = true; expect(planPrey(s)[0]).toEqual(plan);
    s.hidden = false; s.mouse = { x: 1, y: 14 }; expect(planPrey(s)[0]).toEqual(plan);
  });
  it('also stops a beetle when the mouse player intercepts its intended step', () => {
    const s = newGame(); s.mouse = { x: 3, y: 13 }; s.hidden = true; s.turn = 2;
    Object.assign(s.beetles[0], { x: 4, y: 12 });
    expect(planPrey(s)[0].to).toEqual({ x: 3, y: 12 });
    const next = act(s, { type: 'move', dx: 0, dy: -1 }).state;
    expect(next.beetles[0]).toMatchObject({ x: 4, y: 12 }); expect(next.tally.beetle).toBe(0);
    expect(decodeSave(JSON.stringify(next))).toEqual(next);
  });
  it('cancels an entire following chain without overlaps, retargeting or fake history', () => {
    const s = newGame('snake'); s.mouse = { x: 3, y: 17 }; s.hidden = true;
    const mice = s.prey!.filter(p => p.kind === 'mouse');
    mice.forEach((p, i) => Object.assign(p, { x: 4, y: 16 - i, roamTarget: { x: 4, y: 17 - i } }));
    const plans = planPrey(s);
    mice.forEach((p, i) => expect(plans.find(a => a.id === p.id)!.to).toEqual({ x: 4, y: 17 - i }));
    const next = act(s, { type: 'move', dx: 1, dy: 0 }).state;
    mice.forEach(p => {
      const result = next.prey!.find(a => a.id === p.id)!;
      expect(same(result, p)).toBe(true); expect(result.roamRecent).toBeUndefined();
    });
    expect(new Set(next.prey!.map(key)).size).toBe(next.prey!.length);
    expect(decodeSave(JSON.stringify(next))).toEqual(next);
  });
  it('stops at a pounce landing too, while still collecting food already on that landing', () => {
    const s = newGame('snake'); s.mouse = { x: 4, y: 17 }; s.hidden = true; s.turn = 2; s.stillTurns = 2;
    Object.assign(s.prey![0], { x: 5, y: 15, roamTarget: { x: 3, y: 15 } });
    expect(planPrey(s)[0].to).toEqual({ x: 4, y: 15 });
    const next = act(s, { type: 'pounce', dx: 0, dy: -2 }).state;
    expect(next.prey![0]).toMatchObject({ x: 5, y: 15 });
    expect(next.tally.egg).toBe(1); expect(next.tally.mouse).toBe(0); expect(next.levelScore).toBe(10);
    expect(decodeSave(JSON.stringify(next))).toEqual(next);
  });
  it('still allows catching prey by moving onto its current square', () => {
    const s = newGame('snake'); Object.assign(s.prey![0], { x: 3, y: 18 });
    const next = act(s, { type: 'move', dx: 1, dy: 0 }).state;
    expect(next.tally.mouse).toBe(1); expect(next.prey!.some(p => p.id === s.prey![0].id)).toBe(false);
  });
});

function sniffing() {
  const s = newGame('snake'); s.mouse = { x: 3, y: 17 }; s.hidden = true; s.turn = 3;
  Object.assign(s.snakes[0], { x: 4, y: 17 }); return s;
}
describe('raccoon sniff detection', () => {
  it.each([3, 7, 11])('sniffs out an adjacent hidden player on turn %i + 1, without moving or catching yet', turn => {
    const s = sniffing(); s.turn = turn; const before = structuredClone(s);
    expect(planSnakes(s)[0]).toMatchObject({ resting: true, seesMouse: false, to: null });
    const next = act(s, wait).state, r = next.snakes[0];
    expect(s).toEqual(before); expect(r).toMatchObject({ x: 4, y: 17, lastSeen: s.mouse, searchTurns: 2, alert: true });
    expect(next.hidden).toBe(true); expect(next.status).toBe('playing'); expect(next.message).toContain('sniffs out');
    expect(soundForAction(s, next, wait)).toBeNull();
    expect(snakeSeesMouse(next, r)).toBe(true);
    expect(planSnakes(next)[0]).toMatchObject({ target: s.mouse, to: s.mouse, seesMouse: true });
    const restored = decodeSave(JSON.stringify(next))!; expect(restored).toEqual(next);
    expect(planSnakes(restored)).toEqual(planSnakes(next));
    expect(act(next, wait).state.status).toBe('caught');
  });
  it('includes diagonal neighbors', () => {
    const s = sniffing(); s.snakes[0].y = 16;
    expect(act(s, wait).state.snakes[0]).toMatchObject({ lastSeen: s.mouse, alert: true });
  });
  it('updates an old search target to the newly detected hiding place', () => {
    const s = sniffing(); s.snakes[0].lastSeen = { x: 8, y: 9 }; s.snakes[0].lastHeard = { x: 11, y: 11 };
    expect(act(s, wait).state.snakes[0]).toMatchObject({ lastSeen: s.mouse, lastHeard: null, searchTurns: 2 });
  });
  it('does not detect at distance two or across a blocked diagonal rock corner', () => {
    const s = sniffing(); s.snakes[0].x = 5;
    expect(act(s, wait).state.snakes[0]).toMatchObject({ lastSeen: null, alert: false });
    s.mouse = { x: 7, y: 13 }; Object.assign(s.snakes[0], { x: 6, y: 14 }); // rock at 7,14
    expect(act(s, wait).state.snakes[0]).toMatchObject({ lastSeen: null, alert: false });
  });
  it('does not sniff on ordinary turns or consume a sniff during previews/rejected actions', () => {
    const s = sniffing();
    for (let i = 0; i < 5; i++) expect(planSnakes(s)[0].seesMouse).toBe(false);
    expect(act(s, { type: 'move', dx: 2, dy: 0 })).toEqual({ state: s, accepted: false });
    expect(s.snakes[0].lastSeen).toBeNull();
    s.turn = 2;
    expect(act(s, wait).state.snakes[0]).toMatchObject({ lastSeen: null, alert: false });
  });
  it('does not give snake predators in Mouse mode a raccoon sniff ability', () => {
    const s = newGame(); s.mouse = { x: 7, y: 5 }; s.hidden = true; s.turn = 3;
    Object.assign(s.snakes[0], { x: 8, y: 5 });
    expect(act(s, wait).state.snakes[0]).toMatchObject({ lastSeen: null, alert: false });
  });
});
