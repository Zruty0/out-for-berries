export const DEATH_SCORE = -10;
export interface Summary { n: number; mean: number; p5: number; p50: number; p95: number; min: number; max: number }
export interface Curve { kind: 'linear' | 'exponential'; rate: number }
export function summarize(values: readonly number[]): Summary {
  if (!values.length || values.some(v => !Number.isFinite(v))) throw Error('Finite, nonempty observations required');
  const sorted = [...values].sort((a, b) => a - b);
  // Empirical inverse CDF preserves the death atom: >=5% deaths => p5 is -10.
  const q = (p: number) => sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)];
  return { n: sorted.length, mean: sorted.reduce((a, b) => a + b, 0) / sorted.length,
    p5: q(.05), p50: q(.5), p95: q(.95), min: sorted[0], max: sorted.at(-1)! };
}
export function multiplier(difficulty: number, curve: Curve): number {
  if (!Number.isInteger(difficulty) || difficulty < 1 || !Number.isFinite(curve.rate)
    || curve.rate <= 0 || (curve.kind === 'exponential' && curve.rate <= 1)) throw Error('Invalid score curve');
  const value = curve.kind === 'linear' ? 1 + curve.rate * (difficulty - 1) : curve.rate ** (difficulty - 1);
  if (!Number.isFinite(value)) throw Error('Score curve exceeds numeric range; high-tier scoring needs a separate representation');
  return value;
}
export function payout(raw: number, difficulty: number, curve: Curve): number {
  if (raw === DEATH_SCORE) return DEATH_SCORE; // Never multiply the death penalty.
  if (!Number.isFinite(raw) || raw < 0) throw Error('Invalid raw payout');
  return raw * multiplier(difficulty, curve);
}
export function hardening(previous: Summary, next: Summary, tolerance: number): boolean {
  if (!Number.isFinite(tolerance) || tolerance < 0) throw Error('Invalid tolerance');
  return (['p5', 'p50', 'p95'] as const).every(q => next[q] <= previous[q] + tolerance);
}
/** Historical mean-growth experiment only; runtime and CLI no longer fit to means.
 * Fit ONE curve to training means, never change bot policies or per-tier multipliers.
 * A safety margin is explicit; validation is performed later on disjoint seeds.
 */
export function fitCurve(groups: readonly { difficulty: number; raw: readonly number[] }[], kind: Curve['kind'], growth = .10): Curve {
  if (!groups.length || !Number.isFinite(growth) || growth < 0) throw Error('Invalid curve fitting input');
  for (let rate = kind === 'linear' ? .05 : 1.05; rate <= 100; rate += .05) {
    const curve = { kind, rate: Math.round(rate * 100) / 100 };
    let ok = true;
    for (let i = 1; i < groups.length; i++) {
      const a = groups[i - 1], b = groups[i];
      if (b.difficulty <= a.difficulty) continue; // A new species' tier sequence.
      const before = summarize(a.raw.map(x => payout(x, a.difficulty, curve))).mean;
      const after = summarize(b.raw.map(x => payout(x, b.difficulty, curve))).mean;
      if (before <= 0 || after < before * (1 + growth)) { ok = false; break; }
    }
    if (ok) return curve;
  }
  throw Error('No bounded steady curve meets the training target; do not manufacture a pass');
}
