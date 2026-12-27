import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { generateMap, GENERATOR_VERSION } from '../src/calibration/generator';
import { simulate } from '../src/calibration/simulate';
import type { Trial } from '../src/calibration/simulate';
import { fitCurve, hardening, multiplier, payout, summarize } from '../src/calibration/metrics';
import type { Curve } from '../src/calibration/metrics';
import { PLAYER_VERSION } from '../src/calibration/player';
import type { Species } from '../src/game/types';

export async function main(args: string[]): Promise<void> {
  const option = (name: string, fallback: string): string => { const i = args.indexOf('--' + name); return i < 0 ? fallback : args[i + 1]; };
  const count = Number(option('trials', '96')), variants = Number(option('variants', '3'));
  const seed = Number(option('seed', '20261226')), tolerance = Number(option('tolerance', '10'));
  const oracleTries = Number(option('oracle', '3'));
  const tiers = option('tiers', '1,2,3,4,5').split(',').map(Number);
  if (![count, variants].every(n => Number.isInteger(n) && n >= 1) || !Number.isFinite(tolerance) || tolerance < 0
    || !Number.isInteger(oracleTries) || oracleTries < 0 || tiers.some(n => !Number.isInteger(n) || n < 1)
    || tiers.some((n, i) => i > 0 && n <= tiers[i - 1])) throw Error('Invalid calibration arguments');
  const directory = resolve(option('out', '.local/calibration'));
  const started = performance.now();
  const maps = [];
  const groups: { species: Species; difficulty: number; raw: number[]; trials: Trial[] }[] = [];
  for (const species of ['mouse', 'snake'] as const) for (const difficulty of tiers) {
    const group = { species, difficulty, raw: [] as number[], trials: [] as Trial[] };
    for (let version = 0; version < variants; version++) {
      const mapSeed = (seed + (species === 'snake' ? 1000003 : 0) + version * 7919) >>> 0;
      const map = generateMap(species, difficulty, mapSeed);
      const trials: Trial[] = [];
      for (let i = 0; i < count; i++) trials.push(simulate(map, (seed + i * 104729 + version * 65537) >>> 0, i));
      const full = trials.find(t => t.status === 'survived' && t.raw === map.foodValue);
      let witness = full ? simulate(map, full.seed, trials.indexOf(full), { record: true }) : undefined;
      for (let i = 0; !witness && i < oracleTries; i++) {
        const trial = simulate(map, (seed + i * 99991) >>> 0, i, { oracle: true, record: true });
        if (trial.status === 'survived' && trial.raw === map.foodValue) witness = trial;
      }
      maps.push({ ...map, version: version + 1, trials, rawSummary: summarize(trials.flatMap(t => t.raw === null ? [] : [t.raw])),
        fullClearWitness: witness ?? null });
      group.trials.push(...trials); group.raw.push(...trials.flatMap(t => t.raw === null ? [] : [t.raw]));
      const s = maps.at(-1)!.rawSummary;
      console.log(species, 'D' + difficulty, 'v' + (version + 1), 'raw', [s.p5, s.p50, s.p95].join('/'),
        'mean', s.mean.toFixed(1), 'survival', trials.filter(t => t.status === 'survived').length + '/' + count,
        'timeouts', trials.filter(t => t.status === 'timeout').length, 'full-clear', !!witness);
    }
    groups.push(group);
  }
  let curve: Curve | null = null, fittingError: string | null = null;
  const curveKind = option('curve', 'exponential');
  if (!['linear', 'exponential'].includes(curveKind)) throw Error('Unknown curve kind');
  try { curve = args.includes('--rate') ? { kind: curveKind as Curve['kind'], rate: Number(option('rate', '1')) }
    : fitCurve(groups, curveKind as Curve['kind']); } catch (error) { fittingError = String(error); }
  const rows = groups.map(g => ({ species: g.species, difficulty: g.difficulty,
    raw: summarize(g.raw), awarded: curve ? summarize(g.raw.map(x => payout(x, g.difficulty, curve!))) : null,
    multiplier: curve ? multiplier(g.difficulty, curve) : null,
    foodValue: 160, maximum: curve ? 160 * multiplier(g.difficulty, curve) : null,
    survived: g.trials.filter(t => t.status === 'survived').length,
    deaths: g.trials.filter(t => t.status === 'died').length, timeouts: g.trials.filter(t => t.status === 'timeout').length }));
  const checks = rows.slice(1).flatMap((row, i) => {
    const before = rows[i]; if (before.species !== row.species) return [];
    return [{ species: row.species, from: before.difficulty, to: row.difficulty,
      rawHardening: hardening(before.raw, row.raw, tolerance),
      meanRewardIncreasing: !!row.awarded && !!before.awarded && row.awarded.mean > before.awarded.mean,
      maximumIncreasing: !!row.maximum && !!before.maximum && row.maximum > before.maximum }];
  });
  const passed = !fittingError && rows.every(r => r.timeouts === 0) && checks.every(c => c.rawHardening && c.meanRewardIncreasing && c.maximumIncreasing)
    && maps.every(m => m.fullClearWitness);
  const report = { generator: GENERATOR_VERSION, player: PLAYER_VERSION, seed, count, variants, tiers, tolerance,
    curve, fittingError, elapsedSeconds: (performance.now() - started) / 1000, passed,
    note: 'Calibration prototype, not a human difficulty guarantee. Timeouts are censored and fail acceptance. A maximum is only certified when a full-clear action witness exists.',
    rows, checks, maps };
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  const lines = ['# Generator calibration', '', 'Generator: ' + GENERATOR_VERSION + '; player: ' + PLAYER_VERSION,
    'Seed: ' + seed + '; ' + count + ' trials/map; ' + variants + ' variants/tier; raw percentile tolerance: ' + tolerance,
    'Curve: ' + JSON.stringify(curve) + '; all acceptance checks: ' + (passed ? 'PASS' : 'NOT YET PASSING'), '',
    '| Animal | Tier | Raw p5 / p50 / p95 | Raw mean | Awarded mean | Survived | Timeouts | Maximum* |',
    '|---|---:|---|---:|---:|---|---:|---:|',
    ...rows.map(r => '| ' + [r.species, r.difficulty, [r.raw.p5, r.raw.p50, r.raw.p95].join(' / '), r.raw.mean.toFixed(2),
      r.awarded?.mean.toFixed(2) ?? 'n/a', r.survived + '/' + (count * variants), r.timeouts, r.maximum?.toFixed(2) ?? 'n/a'].join(' | ') + ' |'),
    '', '*Food-budget ceiling. Full-clear witnesses: ' + maps.filter(m => m.fullClearWitness).length + '/' + maps.length + '.',
    '', '## Adjacent-tier checks', ...checks.map(c => '- ' + JSON.stringify(c)), '',
    '## Maps', ...maps.flatMap(m => ['### ' + m.species + ' D' + m.difficulty + ' version ' + m.version + ' seed ' + m.seed, '',
      '\`\`\`', ...m.level.tiles.map((row, y) => row.map((tile, x) => {
        if (m.level.start.x === x && m.level.start.y === y) return '@';
        if (m.level.snakes.some(s => s.start.x === x && s.start.y === y)) return 'P';
        const f = m.level.food.find(f => f.x === x && f.y === y); if (f) return f.kind === 'egg' ? 'o' : f.kind === 'seed' ? 's' : 'b';
        if (m.level.beetles.some(f => f.x === x && f.y === y)) return 'i';
        const p = m.level.prey?.find(p => p.x === x && p.y === y); if (p) return p.kind === 'mouse' ? 'm' : 'l';
        return tile === 'rock' ? '#' : tile === 'grass' ? 'g' : tile === 'exit' ? 'E' : '.';
      }).join('')), '\`\`\`', ''])];
  await writeFile(resolve(directory, 'report.md'), lines.join('\n') + '\n');
  console.log(JSON.stringify({ directory, curve, passed, checks, seconds: report.elapsedSeconds }));
  if (args.includes('--strict') && !passed) process.exitCode = 1;
}
