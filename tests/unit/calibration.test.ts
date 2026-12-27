import { describe, expect, it } from 'vitest';
import { createEngine, newGame, act, VALUES, key } from '../../src/game/engine';
import { LEVELS } from '../../src/game/levels';
import { SNAKE_LEVELS } from '../../src/game/snake-levels';
import type { Action } from '../../src/game/types';
import { generateMap, foodValue, validateMap } from '../../src/calibration/generator';
import { DEATH_SCORE, fitCurve, hardening, multiplier, payout, summarize } from '../../src/calibration/metrics';
import { createPlayer, observe } from '../../src/calibration/player';
import { simulate } from '../../src/calibration/simulate';
import { random, shuffle } from '../../src/calibration/random';
import { accepts, envelope, targetBand } from '../../src/calibration/selection';
import { intervals } from '../../src/calibration/uncertainty';

describe('isolated real-engine catalogs', () => {
  it.each(['mouse', 'snake'] as const)('%s default catalog retains identical transitions', species => {
    const isolated = createEngine();
    let a = newGame(species), b = isolated.newGame(species);
    const actions: Action[] = [{ type: 'hide' }, { type: 'wait' }, { type: 'move', dx: 0, dy: -1 }];
    for (let i = 0; i < 80; i++) {
      const action: Action = a.status === 'between' ? { type: 'continue' } : a.status === 'caught' ? { type: 'retry' } : actions[i % actions.length];
      const left = act(a, action), right = isolated.act(b, action);
      expect(left).toEqual(right); a = left.state; b = right.state;
    }
  });
  it('interleaved generated engines never mutate the default levels or each other', () => {
    const before = JSON.stringify([LEVELS, SNAKE_LEVELS]);
    const a = generateMap('mouse', 1, 8), b = generateMap('mouse', 3, 99);
    const ea = createEngine({ mouse: [a.level], snake: [a.level] }), eb = createEngine({ mouse: [b.level], snake: [b.level] });
    const sa = ea.newGame(), sb = eb.newGame();
    expect(ea.levelOf(sa).id).toBe(a.level.id);
    expect(eb.levelOf(sb).id).toBe(b.level.id);
    ea.act(sa, { type: 'wait' }); eb.act(sb, { type: 'wait' });
    expect(JSON.stringify([LEVELS, SNAKE_LEVELS])).toBe(before);
    expect(newGame().mouse).toEqual(LEVELS[0].start);
  });
});

describe('seeded geometry-only generator', () => {
  it('reproduces seeds and gives distinct layouts without using global randomness', () => {
    const a = generateMap('mouse', 2, 7);
    expect(generateMap('mouse', 2, 7)).toEqual(a);
    expect(generateMap('mouse', 2, 8).level.tiles).not.toEqual(a.level.tiles);
    expect(generateMap('mouse', 4, 7).level.tiles).not.toEqual(a.level.tiles);
    const rng = random(7), same = random(7);
    expect(Array.from({ length: 20 }, rng)).toEqual(Array.from({ length: 20 }, same));
    expect(shuffle([1, 2, 3, 4], random(5)).sort()).toEqual([1, 2, 3, 4]);
  });
  it('keeps complete connected inventories, legal patrols and safe starts across species/tiers/seeds', () => {
    for (const species of ['mouse', 'snake'] as const) for (const tier of [1, 2, 3, 4, 5, 10, 30, 100]) for (let seed = 0; seed < 16; seed++) {
      const map = generateMap(species, tier, seed);
      expect(validateMap(map.level)).toEqual([]);
      expect(map.foodValue).toBe(160);
      expect(foodValue(map.level)).toBe(160);
      expect(map.level.width).toBe(species === 'mouse' ? 12 : 14);
      expect(map.level.height).toBe(species === 'mouse' ? 16 : 20);
      expect(map.level.snakes.length).toBe(Math.min(18, 1 + Math.floor((tier - 1) / 3)));
    }
  });
  it('rejects invalid input and detects broken specimens', () => {
    expect(() => generateMap('mouse', 0, 1)).toThrow();
    expect(() => generateMap('mouse', 1, -1)).toThrow();
    const map = generateMap('mouse', 1, 1);
    map.level.food[0] = { ...map.level.food[0], ...map.level.start };
    expect(validateMap(map.level)).toContain('invalid occupants');
  });
});

describe('payout calibration statistics', () => {
  it('separates raw performance, scaled survival and fixed death', () => {
    const curve = { kind: 'exponential' as const, rate: 2 };
    expect(payout(DEATH_SCORE, 5, curve)).toBe(-10);
    expect(payout(0, 5, curve)).toBe(0);
    expect(payout(10, 5, curve)).toBe(160);
    expect(multiplier(3, { kind: 'linear', rate: .5 })).toBe(2);
    expect(() => multiplier(10000, curve)).toThrow(/numeric range/);
    expect(() => payout(-5, 1, curve)).toThrow();
  });
  it('uses empirical quantiles without interpolating away the death mass', () => {
    const raw = [...Array(5).fill(-10), ...Array(95).fill(160)];
    expect(summarize(raw)).toMatchObject({ n: 100, p5: -10, p50: 160, p95: 160, mean: 151.5 });
    expect(summarize([...Array(50).fill(-10), ...Array(50).fill(160)]).p50).toBe(-10);
    expect(() => summarize([])).toThrow();
    expect(() => summarize([NaN])).toThrow();
  });
  it('checks non-increasing RAW percentiles with explicit non-cumulative tolerance', () => {
    const previous = summarize([20, 40, 80]);
    expect(hardening(previous, summarize([-10, 30, 70]), 0)).toBe(true);
    expect(hardening(previous, summarize([20, 45, 80]), 5)).toBe(true);
    expect(hardening(previous, summarize([20, 46, 80]), 5)).toBe(false);
  });
  it('fits one steady curve to rising mean rewards, not per-tier hacks', () => {
    const groups = [{ difficulty: 1, raw: [100, 100, -10] }, { difficulty: 2, raw: [80, -10, -10] },
      { difficulty: 3, raw: [50, -10, -10] }];
    const curve = fitCurve(groups, 'exponential');
    const means = groups.map(g => summarize(g.raw.map(x => payout(x, g.difficulty, curve))).mean);
    expect(means[1]).toBeGreaterThan(means[0]);
    expect(means[2]).toBeGreaterThan(means[1]);
    expect(() => fitCurve([{ difficulty: 1, raw: [10] }, { difficulty: 2, raw: [-10] }], 'exponential')).toThrow();
  });
});

describe('measured selection and independent uncertainty', () => {
  it('uses fixed decreasing performance bands without changing food values', () => {
    expect(targetBand(1, 160).low).toBeGreaterThan(targetBand(2, 160).high);
    expect(accepts(summarize([120, 125, 130]), 1, 160, [], 10)).toBe(true);
    expect(accepts(summarize([160, 160, 160]), 1, 160, [], 10)).toBe(false);
    const history = [summarize([10, 20, 30]), summarize([15, 25, 35])];
    expect(envelope(history)).toMatchObject({ p5: 10, p50: 20, p95: 30 });
    expect(envelope([])).toBeNull();
  });
  it('resamples maps as well as attempts and reproduces its confidence intervals', () => {
    const blocks = [[-10, 20, 100], [-10, -10, 80]], curve = { kind: 'exponential' as const, rate: 2 };
    const result = intervals(blocks, 2, curve, 44, 100);
    expect(intervals(blocks, 2, curve, 44, 100)).toEqual(result);
    expect(result.rawMean[0]).toBeLessThan(result.rawMean[1]);
    expect(result.awardedMean[1]).toBeGreaterThan(result.rawMean[1]);
    expect(() => intervals([], 1, curve, 1)).toThrow();
  });
});

describe('headless simulated play', () => {
  it.each(['mouse', 'snake'] as const)('%s trials are reproducible, immutable and replayable with actual act()', species => {
    const map = generateMap(species, 1, 20261226), before = JSON.stringify(map);
    const trial = simulate(map, 4, 1, { record: true });
    expect(simulate(map, 4, 1, { record: true })).toEqual(trial);
    const engine = createEngine({ mouse: [map.level], snake: [map.level] });
    let state = engine.newGame(species);
    for (const action of trial.actions!) state = engine.act(state, action).state;
    expect(state.turn).toBe(trial.turns);
    expect(state.levelScore).toBe(trial.collected);
    expect(JSON.stringify(map)).toBe(before);
    if (trial.status === 'died') expect(trial.raw).toBe(DEATH_SCORE);
    if (trial.status === 'survived') expect(trial.raw).toBe(state.levelScore);
  });
  it('censors timeouts explicitly instead of silently treating them as deaths or survivors', () => {
    const map = generateMap('mouse', 1, 5);
    const trial = simulate(map, 1, 1, { maxTurns: 0 });
    expect(trial.status).toBe('timeout');
    expect(trial.raw).toBeNull();
  });
  it('hides unknown terrain and animals from the difficulty policy', () => {
    const map = generateMap('snake', 1, 5), engine = createEngine({ mouse: [map.level], snake: [map.level] });
    const state = engine.newGame('snake'), observation = observe(engine, state), visible = new Set(observation.visible);
    expect(observation.tiles.flat().some(t => t === null)).toBe(true);
    expect(observation.food.every(p => visible.has(key(p)))).toBe(true);
    expect(observation.predators.every(p => visible.has(key(p.from)))).toBe(true);
    expect(observe(engine, state, true).tiles.flat().some(t => t === null)).toBe(false);
    expect(observation).not.toHaveProperty('difficulty');
    expect(observation).not.toHaveProperty('seed');
    expect(observation).not.toHaveProperty('foodValue');
    const before = JSON.stringify(observation);
    const choose = createPlayer('snake', 1, 1);
    choose(observation);
    expect(JSON.stringify(observation)).toBe(before);
    expect(map.foodValue).toBe(6 * VALUES.egg + 2 * VALUES.mouse + 2 * VALUES.lizard);
  });
});
