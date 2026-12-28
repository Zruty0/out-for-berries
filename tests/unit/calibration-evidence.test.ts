import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createEngine } from '../../src/game/engine';
import { generateMap } from '../../src/calibration/generator';
import type { GeneratedMap } from '../../src/calibration/generator';
import { payout, summarize } from '../../src/calibration/metrics';
import type { Curve, Summary } from '../../src/calibration/metrics';
import type { Trial } from '../../src/calibration/simulate';

interface Evidence {
  passed: boolean; count: number; screenCount: number; variants: number; tiers: number[]; curve: Curve;
  checks: { rawHardening: boolean; meanRewardIncreasing: boolean; maximumIncreasing: boolean }[];
  individualChecks: { rawHardening: boolean }[];
  maps: (GeneratedMap & { version: number; trials: Trial[]; screeningTrials: Trial[]; rawSummary: Summary; fullClearWitness: Trial })[];
}
const evidence = JSON.parse(readFileSync(new URL('../../calibration/training.json', import.meta.url), 'utf8')) as Evidence;

describe('published calibration evidence', () => {
  it('contains exactly 15 distinct maps per animal and passing independent audits', () => {
    expect(evidence).toMatchObject({ passed: true, variants: 3, tiers: [1, 2, 3, 4, 5], count: 384, screenCount: 192,
      curve: { kind: 'exponential', rate: 1.75 } });
    expect(evidence.maps).toHaveLength(30);
    expect(new Set(evidence.maps.map(m => m.level.id)).size).toBe(30);
    for (const species of ['mouse', 'snake']) for (let difficulty = 1; difficulty <= 5; difficulty++)
      expect(evidence.maps.filter(m => m.species === species && m.difficulty === difficulty)).toHaveLength(3);
    expect(evidence.checks).toHaveLength(8);
    expect(evidence.checks.every(c => c.rawHardening && c.meanRewardIncreasing && c.maximumIncreasing)).toBe(true);
    expect(evidence.individualChecks).toHaveLength(24);
    expect(evidence.individualChecks.every(c => c.rawHardening)).toBe(true);
  });
  it('uses disjoint screening/audit seeds, fixed player mixture and correct death forfeiture', () => {
    for (const map of evidence.maps) {
      expect(map.trials).toHaveLength(evidence.count);
      expect(map.screeningTrials).toHaveLength(evidence.screenCount);
      const screeningSeeds = new Set(map.screeningTrials.map(t => t.seed));
      expect(map.trials.every(t => !screeningSeeds.has(t.seed))).toBe(true);
      for (const profile of ['careful', 'balanced', 'ambitious'])
        expect(map.trials.filter(t => t.profile === profile)).toHaveLength(evidence.count / 3);
      const raw = map.trials.map(t => {
        expect(t.status).not.toBe('timeout');
        expect(t.raw).toBe(t.status === 'died' ? -10 : t.collected);
        expect(payout(t.raw!, map.difficulty, evidence.curve)).toBe(t.status === 'died' ? -10 : t.collected * 1.75 ** (map.difficulty - 1));
        return t.raw!;
      });
      expect(summarize(raw)).toEqual(map.rawSummary);
    }
  });
  it('reproduces all terrain and replays immutable certificates with explicit historical NPC rules', () => {
    for (const map of evidence.maps) {
      expect(generateMap(map.species, map.difficulty, map.seed)).toMatchObject({ level: map.level, foodValue: map.foodValue });
      const engine = createEngine({ mouse: [map.level], snake: [map.level] }, {historicalNpcSnakes:true});
      let state = engine.newGame(map.species);
      expect(map.fullClearWitness.actions?.length).toBeGreaterThan(0);
      for (const action of map.fullClearWitness.actions!) {
        const result = engine.act(state, action);
        expect(result.accepted).toBe(true);
        state = result.state;
      }
      expect(state.status).toBe('won');
      expect(state.levelScore).toBe(map.foodValue);
      expect(state.food).toHaveLength(0);
      expect(state.beetles).toHaveLength(0);
      expect(state.prey ?? []).toHaveLength(0);
    }
  });
});
