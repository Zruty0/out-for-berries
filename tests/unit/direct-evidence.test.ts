import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { DEFAULT_KNOBS, DIRECT_VERSION, generateDirect, generateDirectTrip } from '../../src/calibration/direct-generator';
import { certifyTrip } from '../../src/calibration/direct-viability';
import type { Knobs } from '../../src/calibration/direct-generator';
import type { Trial } from '../../src/calibration/simulate';
import type { Species } from '../../src/game/types';
interface Evidence {
  version: string; seed: number; maps: number; trials: number; knobs: Knobs;
  records: { species: Species; difficulty: number; seed: number; checksum: string; foodValue: number; samples: Trial[]; exits: Trial[];
    escape: ReturnType<typeof certifyTrip>; yieldMean: number; low: number; high: number; within: boolean; timeouts: number }[];
  trips: { species: Species; start: number; version: number; difficulties: number[]; status: string; escape?: ReturnType<typeof certifyTrip> }[];
}
describe('unfiltered direct-generator holdout evidence', () => {
  for (const species of ['mouse', 'snake'] as const) {
    const report = JSON.parse(readFileSync(new URL(`../../calibration/direct/holdout-${species}.json`, import.meta.url), 'utf8')) as Evidence;
    it(`${species}: reproduces every map and verifies every escape without reselection`, () => {
      expect(report.version).toBe(DIRECT_VERSION); expect(report.seed).toBe(90261227);
      expect(report.knobs).toEqual(DEFAULT_KNOBS); expect(report.records).toHaveLength(180);
      expect(new Set(report.records.map(r => r.seed)).size).toBe(180);
      for (const r of report.records) {
        const map = generateDirect(species, r.difficulty, r.seed);
        expect(createHash('sha256').update(JSON.stringify(map.level)).digest('hex')).toBe(r.checksum);
        expect(map.foodValue).toBe(r.foodValue);
        expect(certifyTrip([map])).toEqual(r.escape);
        expect(r.escape.status).toBe('survived');
        expect(r.samples).toHaveLength(48); expect(r.exits).toHaveLength(3);
        const mean = r.samples.reduce((n, t) => n + (t.status === 'survived' ? t.raw! / r.foodValue : 0), 0) / r.samples.length;
        expect(mean).toBeCloseTo(r.yieldMean, 12);
        expect(r.timeouts).toBe(0);
        expect(r.within).toBe(mean >= r.low && mean <= r.high);
        expect(r.low).toBe(Math.max(.1, .70 * .95 ** (r.difficulty - 1) - .20));
        expect(r.high).toBe(Math.min(.95, .70 * .95 ** (r.difficulty - 1) + .20));
      }
      // Record the actual result, not an assertion that the desired 90% reliability was achieved.
      expect(report.records.filter(r => r.within).length).toBe(species === 'mouse' ? 115 : 150);
    });
    it(`${species}: reproduces escalating catalogs and all 72 full-trip escape witnesses`, () => {
      expect(report.trips).toHaveLength(3456);
      expect(report.trips.filter(r => r.status === 'timeout')).toHaveLength(0);
      const witnesses = report.trips.filter(r => r.escape);
      expect(witnesses).toHaveLength(72);
      for (const r of witnesses) {
        const seeds = [0, 1, 2].map(i => (report.seed + 30000023 + r.start * 1009 + r.version * 104729 + i * 99991) >>> 0);
        const maps = generateDirectTrip(species, r.start, seeds);
        expect(maps.map(m => m.difficulty)).toEqual([r.start, r.start + 1, r.start + 2]);
        expect(certifyTrip(maps)).toEqual(r.escape);
        expect(r.escape!.status).toBe('survived');
      }
    });
  }
});
