import { payout, summarize } from './metrics';
import type { Curve } from './metrics';
import { random } from './random';

/** Two-stage descriptive bootstrap: sample MAPS, then attempts within each map.
 * Hundreds of attempts on three maps are not hundreds of independent generated maps.
 */
export function intervals(blocks: readonly (readonly number[])[], difficulty: number, curve: Curve, seed: number, repetitions = 300) {
  if (!blocks.length || blocks.some(b => !b.length)) throw Error('Nonempty map blocks required');
  const rng = random(seed);
  const results = { rawMean: [] as number[], p5: [] as number[], p50: [] as number[], p95: [] as number[], awardedMean: [] as number[], survival: [] as number[] };
  for (let i = 0; i < repetitions; i++) {
    const sample: number[] = [];
    for (let j = 0; j < blocks.length; j++) {
      const block = blocks[Math.floor(rng() * blocks.length)];
      for (let k = 0; k < block.length; k++) sample.push(block[Math.floor(rng() * block.length)]);
    }
    const s = summarize(sample);
    results.rawMean.push(s.mean); results.p5.push(s.p5); results.p50.push(s.p50); results.p95.push(s.p95);
    results.awardedMean.push(summarize(sample.map(x => payout(x, difficulty, curve))).mean);
    results.survival.push(sample.filter(x => x >= 0).length / sample.length);
  }
  const ci = (values: number[]): [number, number] => {
    values.sort((a, b) => a - b);
    return [values[Math.floor(values.length * .025)], values[Math.min(values.length - 1, Math.floor(values.length * .975))]];
  };
  return { rawMean: ci(results.rawMean), p5: ci(results.p5), p50: ci(results.p50), p95: ci(results.p95),
    awardedMean: ci(results.awardedMean), survival: ci(results.survival) };
}
