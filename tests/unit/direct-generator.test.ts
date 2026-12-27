import { describe, expect, it } from 'vitest';
import { DEFAULT_KNOBS, generateDirect, profileFor, foodInventory, generateDirectTrip } from '../../src/calibration/direct-generator';
import { certifyTrip } from '../../src/calibration/direct-viability';
import { reachable, validateMap } from '../../src/calibration/generator';
describe('direct generator experiment', () => {
  it('ties composition to difficulty rather than map seed', () => {
    for (const species of ['mouse', 'snake'] as const) for (const d of [1, 2, 3, 4, 5, 6, 10, 11, 15]) {
      const a = generateDirect(species, d, 1), b = generateDirect(species, d, 2);
      expect(a.profile).toEqual(b.profile);
      expect(a.rockCount).toBe(b.rockCount); expect(a.grassCount).toBe(b.grassCount);
      const interior = a.level.tiles.slice(1, -1).flatMap(row => row.slice(1, -1));
      expect(interior.filter(t => t === 'rock')).toHaveLength(Math.round(interior.length * a.profile.rockDensity));
      expect(interior.filter(t => t === 'grass')).toHaveLength(Math.round((interior.length - a.rockCount) * a.profile.grassDensity));
      expect(a.level.tiles).not.toEqual(b.level.tiles);
      expect(generateDirect(species, d, 1)).toEqual(a);
      expect(validateMap(a.level)).toEqual([]);
      expect(reachable(a.level).size).toBe(a.level.tiles.flat().filter(t => t !== 'rock').length);
      expect(a.level.snakes).toHaveLength(1 + Math.floor((d - 1) / 3));
    }
  });
  it('grows dimensions every five levels and preserves same-tier inventory', () => {
    for (const species of ['mouse', 'snake'] as const) {
      const a = profileFor(species, 1), b = profileFor(species, 5), c = profileFor(species, 6);
      expect(a.width).toBe(b.width); expect(a.height).toBe(b.height);
      expect(c.width).toBe(a.width + DEFAULT_KNOBS.growth); expect(c.height).toBe(a.height + DEFAULT_KNOBS.growth);
      expect(generateDirect(species, 1, 77).foodValue).toBe(160);
      expect(generateDirect(species, 6, 77).foodValue).toBeGreaterThan(160);
      expect(generateDirect(species, 6, 78).foodValue).toBe(generateDirect(species, 6, 77).foodValue);
    }
  });
  it('apportions item density and preserves the species food mix as maps grow', () => {
    for (const species of ['mouse', 'snake'] as const) for (let d = 1; d <= 30; d++) {
      const p = profileFor(species, d), scale = p.width * p.height / (species === 'mouse' ? 192 : 280);
      const inventory = foodInventory(species, p.width, p.height);
      expect(Object.values(inventory).reduce((n, v) => n + v!, 0)).toBe(Math.round((species === 'mouse' ? 14 : 10) * scale));
    }
  });
  it('constructs actually survivable 2–3–4 and size-boundary trips, not repeated tiers', () => {
    for (const species of ['mouse', 'snake'] as const) for (const start of [2, 4, 5, 9, 10, 13]) {
      const trip = generateDirectTrip(species, start, [987, 654, 321]);
      expect(trip.map(m => m.difficulty)).toEqual([start, start + 1, start + 2]);
      expect(certifyTrip(trip).status).toBe('survived');
      for (const map of trip) {
        expect(map.escapeRoute[0]).toEqual(map.level.start);
        expect(map.escapeRoute.at(-1)).toEqual(map.level.exits[0]);
      }
    }
    expect(() => generateDirectTrip('mouse', 1, [1, 1, 2])).toThrow();
    expect(() => generateDirectTrip('mouse', 99, [1, 2, 3])).toThrow();
  });
  it('rejects unsupported inputs explicitly', () => {
    for (const d of [0, 1.5, 101, NaN]) expect(() => profileFor('mouse', d)).toThrow();
    expect(() => generateDirect('mouse', 1, -1)).toThrow();
  });
});
