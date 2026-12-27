import { generateMap } from './calibration/generator';
import { simulate } from './calibration/simulate';
import { accepts, withinBand } from './calibration/selection';
import { summarize } from './calibration/metrics';
import { TRAIL_PRESETS } from './game/trail-presets';
import type { Species } from './game/types';

export interface GenerationRequest { species: Species; difficulty: number; baseSeed: number; exclude: number[] }
export type GenerationReply = { type: 'ready'; seed: number } | { type: 'progress'; candidates: number } | { type: 'error'; message: string };
const scope = globalThis as unknown as { onmessage: ((event: MessageEvent<GenerationRequest>) => void) | null; postMessage(reply: GenerationReply): void };
scope.onmessage = ({ data: request }) => {
  try {
    const preset = TRAIL_PRESETS.find(p => p.species === request.species && p.difficulty === request.difficulty);
    if (!preset || !Number.isInteger(request.baseSeed) || request.baseSeed < 0 || request.baseSeed > 0xffffffff
      || !Array.isArray(request.exclude) || request.exclude.length > 10000) throw Error('Invalid generation request');
    const excluded = new Set(request.exclude);
    for (let candidate = 0; candidate < 150; candidate++) {
      const seed = (request.baseSeed + (request.species === 'snake' ? 1000003 : 0) + request.difficulty * 1009 + candidate * 104729) >>> 0;
      if (excluded.has(seed)) continue;
      const map = generateMap(request.species, request.difficulty, seed);
      scope.postMessage({ type: 'progress', candidates: candidate + 1 });
      const run = (count: number, phase: number, start = 0) => Array.from({ length: count }, (_, n) =>
        simulate(map, (request.baseSeed + phase * 10000019 + (start + n) * 104729) >>> 0, start + n));
      const pilot = run(12, 1);
      if (pilot.some(t => t.raw === null) || !withinBand(summarize(pilot.map(t => t.raw!)), request.difficulty, 160, .40)) continue;
      const preliminary = run(48, 2);
      if (preliminary.some(t => t.raw === null) || !withinBand(summarize(preliminary.map(t => t.raw!)), request.difficulty, 160, .25)) continue;
      const trials = [...preliminary, ...run(144, 2, 48)];
      if (trials.some(t => t.raw === null) || !accepts(summarize(trials.map(t => t.raw!)), request.difficulty, 160, [preset.raw], 10)) continue;
      let fullClear = trials.some(t => t.status === 'survived' && t.raw === 160);
      for (let i = 0; !fullClear && i < 12; i++) {
        const proof = simulate(map, (request.baseSeed + i * 99991) >>> 0, i, { oracle: true });
        fullClear = proof.status === 'survived' && proof.raw === 160;
      }
      if (!fullClear) continue;
      scope.postMessage({ type: 'ready', seed }); return;
    }
    throw Error('No suitable trail found in this batch. Try again for a fresh search.');
  } catch (error) { scope.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'Trail generation failed.' }); }
};
