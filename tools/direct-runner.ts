import { mkdir, writeFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { DEFAULT_KNOBS, DIRECT_VERSION, generateDirect, generateDirectTrip } from '../src/calibration/direct-generator';
import type { Knobs } from '../src/calibration/direct-generator';
import { simulate } from '../src/calibration/simulate';
import { certifyTrip } from '../src/calibration/direct-viability';
import { summarize } from '../src/calibration/metrics';
import { createEngine } from '../src/game/engine';
import { createPlayer, observe } from '../src/calibration/player';
import type { Species } from '../src/game/types';
export async function main(args: string[]) {
  const option = (name: string, fallback: string) => { const i = args.indexOf('--' + name); return i < 0 ? fallback : args[i + 1]; };
  const seed = Number(option('seed', '20261227')), maps = Number(option('maps', '6')), trials = Number(option('trials', '12'));
  const speciesList = option('species', 'mouse,snake').split(',') as Species[];
  const tiers = option('tiers', '1,2,3,4,5,6,7,8,9,10,11,12').split(',').map(Number);
  const overrides = JSON.parse(option('knobs', '{}')) as Partial<Knobs>, knobs = { ...DEFAULT_KNOBS, ...overrides };
  const directory = resolve(option('out', '.local/direct-pilot')); await mkdir(directory, { recursive: true });
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || !Number.isInteger(maps) || maps < 1 || !Number.isInteger(trials) || trials < 3 || trials % 3
    || speciesList.some(s => !['mouse', 'snake'].includes(s)) || tiers.some(d => !Number.isInteger(d) || d < 1 || d > 100)) throw Error('Invalid experiment arguments');
  let exists = false; try { await access(resolve(directory, 'report.json')); exists = true; } catch { /* New output. */ }
  if (exists) throw Error('Refusing to overwrite a completed experiment');
  const rows: any[] = [], records: any[] = [], started = performance.now();
  for (const species of speciesList) for (const difficulty of tiers) {
    const group: any[] = [];
    for (let version = 0; version < maps; version++) {
      const mapSeed = (seed + difficulty * 1009 + version * 104729 + (species === 'snake' ? 1000003 : 0)) >>> 0;
      const begin = performance.now(), map = generateDirect(species, difficulty, mapSeed, knobs), generationMs = performance.now() - begin;
      const proofBegin = performance.now();
      const escape = certifyTrip([map]);
      const proofMs = performance.now() - proofBegin;
      const samples = Array.from({ length: trials }, (_, i) => simulate(map, (mapSeed + 10000019 + i * 99991) >>> 0, i));
      const exits = Array.from({ length: 3 }, (_, i) => simulate(map, (mapSeed + 20000033 + i * 99991) >>> 0, 0, { exitOnly: true }));
      const yieldMean = samples.reduce((n, t) => n + (t.status === 'survived' ? t.raw! / map.foodValue : 0), 0) / trials;
      const target = .70 * .95 ** (difficulty - 1), low = Math.max(.10, target - .20), high = Math.min(.95, target + .20);
      const record = { species, difficulty, version, seed: mapSeed, checksum: createHash('sha256').update(JSON.stringify(map.level)).digest('hex'), profile: map.profile, foodValue: map.foodValue, generationMs, proofMs,
        escape: { status: escape.status, turns: escape.turns, actions: escape.actions }, samples, exits, yieldMean,
        low, high, within: yieldMean >= low && yieldMean <= high && samples.every(t => t.status !== 'timeout'), timeouts: samples.filter(t => t.status === 'timeout').length };
      records.push(record); group.push(record);
    }
    const row = { species, difficulty, dimensions: group[0].profile.width + 'x' + group[0].profile.height, predators: group[0].profile.predators,
      rock: group[0].profile.rockDensity, grass: group[0].profile.grassDensity, food: group[0].foodValue,
      yield: group.reduce((n, r) => n + r.yieldMean, 0) / maps,
      survival: group.flatMap(r => r.samples).filter(t => t.status === 'survived').length / (maps * trials),
      exitSurvival: group.flatMap(r => r.exits).filter(t => t.status === 'survived').length / (maps * 3),
      viable: group.filter(r => r.escape.status === 'survived').length,
      within: group.filter(r => r.within && !r.timeouts).length, maps, timeouts: group.reduce((n, r) => n + r.timeouts, 0),
      generationMs: summarize(group.map(r => r.generationMs)), proofMs: summarize(group.map(r => r.proofMs)) };
    rows.push(row); console.log(JSON.stringify(row));
    await writeFile(resolve(directory, 'checkpoint.json'), JSON.stringify({ version: DIRECT_VERSION, seed, maps, trials, knobs, rows, records }));
  }
  const trips: any[] = [];
  if (args.includes('--trips')) for (const species of speciesList) for (const start of [1, 2, 4, 5, 9, 10]) for (let version = 0; version < maps; version++) {
    const stages = generateDirectTrip(species, start, [0, 1, 2].map(i => (seed + 30000023 + start * 1009 + version * 104729 + i * 99991) >>> 0), knobs);
    const engine = createEngine({ mouse: stages.map(m => m.level), snake: stages.map(m => m.level) });
    for (let trial = 0; trial < trials; trial++) {
      let state = engine.newGame(species), choose = createPlayer(species, (seed + trial * 99991) >>> 0, trial);
      let steps = 0, timeout = false;
      while (state.status === 'playing' || state.status === 'between') {
        if (state.status === 'between') { state = engine.act(state, { type: 'continue' }).state; choose = createPlayer(species, (seed + trial * 99991 + state.levelIndex * 104729) >>> 0, trial); }
        if (state.turn >= engine.levelOf(state).width * engine.levelOf(state).height * 4) { timeout = true; break; }
        const result = engine.act(state, choose(observe(engine, state)));
        if (!result.accepted) throw Error('Invalid trip action');
        state = result.state; steps++;
      }
      trips.push({ species, start, version, trial, escape: trial === 0 ? certifyTrip(stages) : undefined, difficulties: stages.map(m => m.difficulty), status: timeout ? 'timeout' : state.status,
        stage: state.levelIndex, steps, delivered: state.status === 'won' ? state.completed.reduce((n, r) => n + r.score, 0) / stages.reduce((n, m) => n + m.foodValue, 0) : 0 });
    }
  }
  const result = { version: DIRECT_VERSION, seed, maps, trials, knobs, rows, records, trips, seconds: (performance.now() - started) / 1000,
    note: 'Every structural proposal is included. No performance screening or map reselection. Escape witness is one actual-engine replay of a constructed route, not a full-clear proof. Timeouts are reported and fail in-band acceptance; provisional normalized-yield target = .70*.95^(d-1) ±.20, bounded below at .10. These broad bands are not comparable to the old narrow raw-mean bands.' };
  await writeFile(resolve(directory, 'report.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ seconds: result.seconds, maps: records.length, within: records.filter(r => r.within && !r.timeouts).length, viable: records.filter(r => r.escape.status === 'survived').length, trips: trips.length }));
}
