import { createServer } from 'vite';
import { readFile, writeFile } from 'node:fs/promises';
const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const { generateDirect } = await server.ssrLoadModule('/src/calibration/direct-generator.ts');
  const colors = { rock: '#616b70', grass: '#456d46', ground: '#d8c798', exit: '#f7f3da' };
  let body = '<rect width="1392" height="760" fill="#f5f1e7"/><text x="24" y="26" font-size="18">Offline topology samples · two seeds per level · green grass / gray rock / gold food / red predators / white start</text>';
  for (const [row, species] of ['mouse', 'snake'].entries()) {
    const evidence = JSON.parse(await readFile('calibration/direct/holdout-' + species + '.json', 'utf8'));
    for (const [column, pair] of [[2, 0], [2, 1], [3, 0], [3, 1], [4, 0], [4, 1]].entries()) {
      const record = evidence.records.find(r => r.difficulty === pair[0] && r.version === pair[1]);
      const { level, profile } = generateDirect(species, record.difficulty, record.seed, evidence.knobs);
      const x0 = 24 + column * 228, y0 = 72 + row * 342, cell = 13;
      body += '<g transform="translate(' + x0 + ',' + y0 + ')"><text y="-20" font-size="15">' + species + ' · level ' + record.difficulty + ' · seed ' + pair[1] + '</text>';
      for (let y = 0; y < level.height; y++) for (let x = 0; x < level.width; x++)
        body += '<rect x="' + x * cell + '" y="' + y * cell + '" width="' + cell + '" height="' + cell + '" fill="' + colors[level.tiles[y][x]] + '"/>';
      const dot = (p, color, radius) => '<circle cx="' + (p.x + .5) * cell + '" cy="' + (p.y + .5) * cell + '" r="' + radius + '" fill="' + color + '" stroke="#181818" stroke-width=".6"/>';
      for (const p of [...level.food, ...level.beetles, ...(level.prey ?? [])]) body += dot(p, '#f5c344', 2.7);
      for (const p of level.snakes) body += dot(p.start, '#c22e32', 4.5);
      body += dot(level.start, '#fff', 4.5);
      body += '<text y="' + (level.height * cell + 20) + '" font-size="12">Rock ' + Math.round(profile.rockDensity * 100) + '% · grass ' + Math.round(profile.grassDensity * 100) + '% · predators ' + profile.predators + '</text></g>';
    }
  }
  await writeFile('calibration/direct/gallery.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="1392" height="760" viewBox="0 0 1392 760" font-family="sans-serif">' + body + '</svg>');
} finally { await server.close(); }
