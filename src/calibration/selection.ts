import type { Summary } from './metrics';
import { hardening } from './metrics';
export const SELECTOR_VERSION = 'measured-band-v1';
/** Provisional raw-performance bands, not score multipliers.
 * Proposed maps are accepted by measured play; counts/geometry alone cannot rank difficulty.
 * A fresh game would need this same screening step (or a separately validated surrogate).
 */
export function targetBand(difficulty: number, maximum: number, width = .10): { low: number; high: number } {
  const center = (maximum + 10) * .8 * .78 ** (difficulty - 1);
  return { low: center * (1 - width) - 10, high: center * (1 + width) - 10 };
}
export function withinBand(summary: Summary, difficulty: number, maximum: number, width = .10): boolean {
  const band = targetBand(difficulty, maximum, width);
  return summary.mean >= band.low && summary.mean <= band.high;
}
export function envelope(summaries: readonly Summary[]): Summary | null {
  if (!summaries.length) return null;
  return { ...summaries[0], p5: Math.min(...summaries.map(s => s.p5)),
    p50: Math.min(...summaries.map(s => s.p50)), p95: Math.min(...summaries.map(s => s.p95)) };
}
export function accepts(summary: Summary, difficulty: number, maximum: number, earlier: readonly Summary[], tolerance: number): boolean {
  const reference = envelope(earlier);
  return withinBand(summary, difficulty, maximum) && (!reference || hardening(reference, summary, tolerance));
}
