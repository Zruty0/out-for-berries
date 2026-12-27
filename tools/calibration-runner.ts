import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { generateMap, GENERATOR_VERSION } from '../src/calibration/generator';
import type { GeneratedMap } from '../src/calibration/generator';
import { simulate } from '../src/calibration/simulate';
import type { Trial } from '../src/calibration/simulate';
import { hardening, multiplier, payout, summarize } from '../src/calibration/metrics';
import type { Curve, Summary } from '../src/calibration/metrics';
import { SCORE_RATE } from '../src/game/scoring';
import { accepts, envelope, SELECTOR_VERSION, targetBand, withinBand } from '../src/calibration/selection';
import { intervals } from '../src/calibration/uncertainty';
import { PLAYER_VERSION } from '../src/calibration/player';

interface Specimen extends GeneratedMap {
  version: number; candidates: number; screening: Summary; screeningTrials: Trial[]; trials: Trial[];
  rawSummary: Summary; fullClearWitness: Trial | null;
}
const rawOf = (trials: readonly Trial[]): number[] => trials.flatMap(t => t.raw === null ? [] : [t.raw]);

export async function main(args: string[]): Promise<void> {
  const allowed = ['trials', 'screen', 'pilot', 'variants', 'seed', 'tolerance', 'oracle', 'tiers', 'out', 'curve', 'rate', 'max-candidates', 'strict', 'unfiltered'];
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('--') || !allowed.includes(args[i].slice(2))) throw Error('Unknown argument: ' + args[i]);
    if (!['--strict', '--unfiltered'].includes(args[i])) {
      if (!args[i + 1] || args[i + 1].startsWith('--')) throw Error('Missing argument value: ' + args[i]);
      i++;
    }
  }
  const option = (name: string, fallback: string): string => { const i = args.indexOf('--' + name); return i < 0 ? fallback : args[i + 1]; };
  const count = Number(option('trials', '384')), screenCount = Number(option('screen', '192')), pilotCount = Number(option('pilot', '12'));
  const variants = Number(option('variants', '3')), seed = Number(option('seed', '20261226'));
  const tolerance = Number(option('tolerance', '10')), oracleTries = Number(option('oracle', '12'));
  const limit = Number(option('max-candidates', '150')), filtered = !args.includes('--unfiltered');
  const tiers = option('tiers', '1,2,3,4,5').split(',').map(Number);
  const curveKind = option('curve', 'exponential');
  if (![count, screenCount, pilotCount].every(n => Number.isInteger(n) && n >= 3 && n % 3 === 0)
    || ![variants, limit].every(n => Number.isInteger(n) && n > 0)
    || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff
    || !Number.isFinite(tolerance) || tolerance < 0 || !Number.isInteger(oracleTries) || oracleTries < 0
    || tiers.some(n => !Number.isInteger(n) || n < 1 || n > 10000)
    || tiers.some((n, i) => i > 0 && n <= tiers[i - 1]) || !['linear', 'exponential'].includes(curveKind)) throw Error('Invalid calibration arguments (trial counts must preserve the equal three-profile mixture)');
  const directory = resolve(option('out', '.local/calibration'));
  const started = performance.now(), maps: Specimen[] = [], failures: string[] = [];
  let simulatedAttempts = 0, proposals = 0;
  const run = (map: GeneratedMap, n: number, phase: number, version: number, start = 0): Trial[] => {
    const results: Trial[] = [];
    for (let i = start; i < start + n; i++) {
      results.push(simulate(map, (seed + phase * 10000019 + i * 104729 + version * 65537) >>> 0, i));
      simulatedAttempts++;
    }
    return results;
  };
  for (const species of ['mouse', 'snake'] as const) for (const difficulty of tiers) for (let version = 0; version < variants; version++) {
    const earlier = maps.filter(m => m.species === species && m.version === version + 1).map(m => m.screening);
    let selected = false;
    for (let attempt = 0; attempt < (filtered ? limit : 1); attempt++) {
      proposals++;
      const mapSeed = (seed + (species === 'snake' ? 1000003 : 0) + difficulty * 1009 + version * 7919 + attempt * 104729) >>> 0;
      const map = generateMap(species, difficulty, mapSeed);
      const pilot = run(map, pilotCount, 1, version);
      if (!rawOf(pilot).length || filtered && (pilot.some(t => t.status === 'timeout') || !withinBand(summarize(rawOf(pilot)), difficulty, map.foodValue, .40))) continue;
      const preliminary = run(map, Math.min(screenCount, 48), 2, version);
      if (!rawOf(preliminary).length || filtered && !withinBand(summarize(rawOf(preliminary)), difficulty, map.foodValue, .25)) continue;
      const screening = [...preliminary, ...run(map, screenCount - preliminary.length, 2, version, preliminary.length)], raw = rawOf(screening);
      if (!raw.length || filtered && (screening.some(t => t.status === 'timeout') || !accepts(summarize(raw), difficulty, map.foodValue, earlier, tolerance))) continue;
      const fullIndex = screening.findIndex(t => t.status === 'survived' && t.raw === map.foodValue);
      let witness = fullIndex < 0 ? null : simulate(map, screening[fullIndex].seed, fullIndex, { record: true });
      for (let i = 0; !witness && i < oracleTries; i++) {
        simulatedAttempts++;
        const trial = simulate(map, (seed + i * 99991) >>> 0, i, { oracle: true, record: true });
        if (trial.status === 'survived' && trial.raw === map.foodValue) witness = trial;
      }
      if (filtered && !witness) continue;
      // Audit attempts are INDEPENDENT of selection. Never discard/reselect a map based on this result.
      const trials = run(map, count, 3, version);
      if (!rawOf(trials).length) { failures.push(species + ' D' + difficulty + ' v' + (version + 1) + ': all audit attempts censored'); break; }
      const rawSummary = summarize(rawOf(trials));
      maps.push({ ...map, version: version + 1, candidates: attempt + 1, screening: summarize(raw), screeningTrials: screening, trials, rawSummary, fullClearWitness: witness });
      selected = true;
      console.log(species, 'D' + difficulty, 'v' + (version + 1), 'candidates', attempt + 1,
        'AUDIT', [rawSummary.p5, rawSummary.p50, rawSummary.p95].join('/'), 'mean', rawSummary.mean.toFixed(1),
        'survived', trials.filter(t => t.status === 'survived').length + '/' + count, 'full-clear', !!witness);
      break;
    }
    if (!selected) { const error = species + ' D' + difficulty + ' v' + (version + 1) + ': no acceptable specimen within budget'; failures.push(error); console.log(error); }
  }
  const groups = (['mouse', 'snake'] as const).flatMap(species => tiers.map(difficulty => ({
    species, difficulty, maps: maps.filter(m => m.species === species && m.difficulty === difficulty),
  }))).filter(g => g.maps.length);
  let curve: Curve | null = null, fittingError: string | null = null;
  // Maximum reward grows steadily; mean reward is descriptive, never a fitting/acceptance target.
  try { curve = { kind: curveKind as Curve['kind'], rate: Number(option('rate', curveKind === 'linear' ? '0.025' : String(SCORE_RATE))) };
    for (const tier of tiers) multiplier(tier, curve);
  } catch (error) { fittingError = String(error); curve = null; }
  const rows = groups.map(g => {
    const trials = g.maps.flatMap(m => m.trials), blocks = g.maps.map(m => rawOf(m.trials)), raw = blocks.flat();
    return { species: g.species, difficulty: g.difficulty, specimens: g.maps.length,
      raw: summarize(raw), awarded: curve ? summarize(raw.map(x => payout(x, g.difficulty, curve!))) : null,
      multiplier: curve ? multiplier(g.difficulty, curve) : null,
      foodValue: g.maps[0].foodValue, maximum: curve ? g.maps[0].foodValue * multiplier(g.difficulty, curve) : null,
      survived: trials.filter(t => t.status === 'survived').length, deaths: trials.filter(t => t.status === 'died').length,
      timeouts: trials.filter(t => t.status === 'timeout').length,
      intervals95: curve ? intervals(blocks, g.difficulty, curve, seed + g.difficulty) : null };
  });
  const checks = rows.flatMap((row, i) => {
    const earlier = rows.slice(0, i).filter(r => r.species === row.species);
    if (!earlier.length) return [];
    const before = earlier.at(-1)!, reference = envelope(earlier.map(r => r.raw))!;
    return [{ species: row.species, from: before.difficulty, to: row.difficulty,
      rawHardening: hardening(reference, row.raw, tolerance),
      meanRewardIncreasing: !!row.awarded && !!before.awarded && row.awarded.mean > before.awarded.mean,
      maximumIncreasing: !!row.maximum && !!before.maximum && row.maximum > before.maximum }];
  });
  const individualChecks = maps.flatMap((map, i) => {
    const earlier = maps.slice(0, i).filter(m => m.species === map.species && m.version === map.version);
    const reference = envelope(earlier.map(m => m.rawSummary));
    return reference ? [{ species: map.species, difficulty: map.difficulty, version: map.version,
      rawHardening: hardening(reference, map.rawSummary, tolerance) }] : [];
  });
  const passed = !fittingError && !failures.length && maps.length === tiers.length * variants * 2
    && rows.every(r => r.timeouts === 0) && checks.every(c => c.rawHardening && c.maximumIncreasing)
    && individualChecks.every(c => c.rawHardening) && maps.every(m => m.fullClearWitness);
  const report = { generator: GENERATOR_VERSION, selector: filtered ? SELECTOR_VERSION : null, player: PLAYER_VERSION,
    seed, count, screenCount, pilotCount, variants, tiers, tolerance, oracleTries, limit, proposals, simulatedAttempts,
    curve, fittingError, failures, elapsedSeconds: (performance.now() - started) / 1000, passed,
    note: 'Measured rejection generator, not a human difficulty guarantee. Audit attempts never affect map acceptance. The score curve is fixed in advance; awarded mean may decline with difficulty and is not an acceptance criterion. Timeouts are censored and fail acceptance. Full-clear action witnesses certify the food ceiling. Confidence intervals resample maps then attempts. Three calibration specimens do not validate arbitrary unseen seeds or extreme tiers.',
    rows, checks, individualChecks, maps };
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  const lines = ['# Generator calibration', '', 'Generator: ' + GENERATOR_VERSION + '; selector: ' + report.selector + '; player: ' + PLAYER_VERSION,
    'Seed: ' + seed + '; ' + count + ' independent audit trials/map; ' + screenCount + ' selection trials/map; ' + variants + ' variants/tier.',
    'Raw percentile tolerance: ' + tolerance + ' points against the running lower envelope (no cumulative upward drift).',
    'Curve: ' + JSON.stringify(curve) + '; all acceptance checks: **' + (passed ? 'PASS' : 'NOT YET PASSING') + '**', '',
    '| Animal | Tier | Raw p5 / p50 / p95 | Raw mean | Awarded mean | Survived | Timeouts | Maximum |',
    '|---|---:|---|---:|---:|---|---:|---:|',
    ...rows.map(r => '| ' + [r.species, r.difficulty, [r.raw.p5, r.raw.p50, r.raw.p95].join(' / '), r.raw.mean.toFixed(2),
      r.awarded?.mean.toFixed(2) ?? 'n/a', r.survived + '/' + (r.raw.n + r.timeouts), r.timeouts, r.maximum?.toFixed(2) ?? 'n/a'].join(' | ') + ' |'),
    '', 'Full-clear witnesses: ' + maps.filter(m => m.fullClearWitness).length + '/' + maps.length + '.',
    'Candidates: ' + proposals + '; simulated attempts: ' + simulatedAttempts + '; elapsed: ' + report.elapsedSeconds.toFixed(1) + ' seconds.',
    '', report.note, '', '## Aggregate audit checks', ...checks.map(c => '- ' + JSON.stringify(c)),
    '', '## Individual specimen audit checks', ...individualChecks.map(c => '- ' + JSON.stringify(c)),
    '', '## Failures', ...failures.map(f => '- ' + f), fittingError ?? 'No score-curve error.',
    '', '## Maps', ...maps.flatMap(m => ['### ' + m.species + ' D' + m.difficulty + ' version ' + m.version + ' seed ' + m.seed,
      'Screening target mean: ' + JSON.stringify(targetBand(m.difficulty, m.foodValue)) + '; audit p5/p50/p95: ' + [m.rawSummary.p5, m.rawSummary.p50, m.rawSummary.p95].join('/'), '',
      '\`\`\`', ...m.level.tiles.map((row, y) => row.map((tile, x) => {
        if (m.level.start.x === x && m.level.start.y === y) return '@';
        if (m.level.snakes.some(s => s.start.x === x && s.start.y === y)) return 'P';
        const f = m.level.food.find(f => f.x === x && f.y === y); if (f) return f.kind === 'egg' ? 'o' : f.kind === 'seed' ? 's' : 'b';
        if (m.level.beetles.some(f => f.x === x && f.y === y)) return 'i';
        const p = m.level.prey?.find(p => p.x === x && p.y === y); if (p) return p.kind === 'mouse' ? 'm' : 'l';
        return tile === 'rock' ? '#' : tile === 'grass' ? 'g' : tile === 'exit' ? 'E' : '.';
      }).join('')), '\`\`\`', ''])];
  await writeFile(resolve(directory, 'report.md'), lines.join('\n') + '\n');
  console.log(JSON.stringify({ directory, curve, passed, checks, failedIndividualChecks: individualChecks.filter(c => !c.rawHardening), failures, seconds: report.elapsedSeconds }));
  if (args.includes('--strict') && !passed) process.exitCode = 1;
}
