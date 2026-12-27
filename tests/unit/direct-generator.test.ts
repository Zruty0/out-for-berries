import { describe, expect, it } from 'vitest';
import { DEFAULT_KNOBS, generateDirect, profileFor } from '../../src/calibration/direct-generator';
import { reachable, validateMap } from '../../src/calibration/generator';
describe('direct generator experiment', () => {
  it('ties composition to difficulty rather than map seed', () => {
    for (const species of ['mouse', 'snake'] as const) for (const d of [1, 2, 3, 4, 5, 6, 10, 11, 15]) {
      const a = generateDirect(species, d, 1), b = generateDirect(species, d, 2);
      expect(a.profile).toEqual(b.profile);
      expect(a.rockCount).toBe(b.rockCount); expect(a.grassCount).toBe(b.grassCount);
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
  it('rejects unsupported inputs explicitly', () => {
    for (const d of [0, 1.5, 101, NaN]) expect(() => profileFor('mouse', d)).toThrow();
    expect(() => generateDirect('mouse', 1, -1)).toThrow();
  });
});
