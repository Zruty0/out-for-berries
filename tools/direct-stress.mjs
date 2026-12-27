import { createServer } from 'vite';
import { mkdir, writeFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';
const out = resolve(process.argv[2] ?? '.local/direct-stress');
try { await access(out + '/report.json'); throw Error('Output already exists'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
await mkdir(out, { recursive: true });
const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const { generateDirect, DIRECT_VERSION } = await server.ssrLoadModule('/src/calibration/direct-generator.ts');
  const { certifyTrip } = await server.ssrLoadModule('/src/calibration/direct-viability.ts');
  const { summarize } = await server.ssrLoadModule('/src/calibration/metrics.ts');
  const records = [];
  for (const species of ['mouse', 'snake']) for (const difficulty of [1, 3, 5, 6, 10, 11, 15, 16, 20, 21, 30, 50, 100]) {
    const count = difficulty === 100 ? 2 : 10;
    for (let i = 0; i < count; i++) {
      const seed = (60261227 + difficulty * 1009 + i * 104729 + (species === 'snake' ? 1000003 : 0)) >>> 0;
      const start = performance.now();
      try {
        const map = generateDirect(species, difficulty, seed), generated = performance.now();
        const proof = certifyTrip([map]), done = performance.now();
        const adjacency = {};
        for (const tile of ['rock', 'grass']) {
          let same = 0, edges = 0, cells = 0;
          for (let y = 1; y < map.level.height - 1; y++) for (let x = 1; x < map.level.width - 1; x++) if (map.level.tiles[y][x] === tile) {
            cells++;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (x + dx > 0 && x + dx < map.level.width - 1 && y + dy > 0 && y + dy < map.level.height - 1) {
              edges++; if (map.level.tiles[y + dy][x + dx] === tile) same++;
            }
          }
          adjacency[tile] = { adjacentFraction: same / edges, independentExpectation: cells / ((map.level.width - 2) * (map.level.height - 2)) };
        }
        records.push({ species, difficulty, seed, width: map.level.width, height: map.level.height, generationMs: generated - start, proofMs: done - generated, totalMs: done - start, status: proof.status, adjacency });
      } catch (error) { records.push({ species, difficulty, seed, error: String(error) }); }
    }
    const group = records.filter(r => r.species === species && r.difficulty === difficulty);
    console.log(JSON.stringify({ species, difficulty, attempted: count, viable: group.filter(r => r.status === 'survived').length, failures: group.filter(r => r.error), timing: group.filter(r => !r.error).length ? summarize(group.filter(r => !r.error).map(r => r.totalMs)) : null }));
    await writeFile(out + '/checkpoint.json', JSON.stringify({ version: DIRECT_VERSION, records }));
  }
  await writeFile(out + '/report.json', JSON.stringify({ version: DIRECT_VERSION, seed: 60261227, records, note: 'Structural/replay stress test only, not difficulty calibration. Desktop Node timings, not phone hardware.' }, null, 2));
} finally { await server.close(); }
