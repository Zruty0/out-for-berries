import { readFile, writeFile } from 'node:fs/promises';
const root = 'calibration/direct/';
const percent = n => (100 * n).toFixed(1) + '%';
const mouse = JSON.parse(await readFile(root + 'holdout-mouse.json', 'utf8'));
const snake = JSON.parse(await readFile(root + 'holdout-snake.json', 'utf8'));
const stress = JSON.parse(await readFile(root + 'stress.json', 'utf8'));
const reports = [mouse, snake], records = reports.flatMap(r => r.records);
const hits = records.filter(r => r.within && !r.timeouts).length;
const exits = records.flatMap(r => r.exits);
const lines = ['# Direct-generator independent validation', '',
  'Frozen distribution: `direct-woodland-experiment-v6`, source `9c28c4d`. Master seed **90261227**, disjoint from tuning seed 20261227. Output-identical selection/caching optimizations were subsequently checked against all 360 map checksums; no difficulty tuning or map reselection used these results.', '',
  'Both animals × 15 difficulties × 12 maps × 48 ordinary foraging attempts = **360 maps / 17,280 attempts**. Three equal fixed forager profiles, unchanged animal mechanics. Difficulties 13–15 extend beyond the exploratory tuning range of 1–12.', '',
  'Predeclared diagnostic: mean delivered food / available food, counting death as zero; target `0.70 × 0.95^(difficulty−1) ± 0.20`, lower floor 0.10, upper ceiling 0.95. A timeout fails acceptance. This is NOT awarded score, and these broad normalized bands are NOT comparable to the shipped selector’s narrow raw-score bands.', '',
  `**${hits}/360 (${percent(hits / 360)}) maps within band.** The provisional ~90% reliability goal was not met. There are 12 independent maps per animal/level, not 576 independent maps. Results describe these bots, not human difficulty.`, '',
  `**${records.filter(r => r.escape.status === 'survived').length}/360** constructed escape witnesses replay successfully. The separate partial-observation exit policy survived **${exits.filter(t => t.status === 'survived').length}/${exits.length}** attempts. No standalone foraging timeouts. These are escape proofs, not full-food certificates.`, ''];
for (const r of reports) {
  const species = r.records[0].species;
  lines.push('## ' + species, '', '| Difficulty | Size | Predators | Food value | Mean delivered | Forager survival | Maps in band |', '|---:|:---:|---:|---:|---:|---:|---:|');
  for (const row of r.rows) lines.push(`| ${row.difficulty} | ${row.dimensions} | ${row.predators} | ${row.food} | ${percent(row.yield)} | ${percent(row.survival)} | ${row.within}/${row.maps} |`);
  const bad = r.records.filter(x => !x.within || x.timeouts);
  lines.push('', `Within: **${r.records.length - bad.length}/${r.records.length}**. Below band: ${bad.filter(x => x.yieldMean < x.low).length}; above: ${bad.filter(x => x.yieldMean > x.high).length}.`, '');
}
lines.push('## Sequential trips', '',
  '6,912 no-retry trip attempts across 144 catalogs; starts 1, 2, 4, 5, 9, 10 each use difficulties N/N+1/N+2. A death ends this measurement; it does NOT model eventual completion after retries or imply the live game loses completed-stage receipts. Final delivery is zero unless all three exits are reached. No trip timeouts.', '',
  '**144/144 complete-trip escape witnesses replayed.** These use the actual engine’s stage transitions, not just three independent wins.', '',
  '| Animal | Difficulties | Attempts | No-retry homecomings | Mean delivered across all attempts |', '|:---|:---|---:|---:|---:|');
for (const r of reports) for (const start of [1, 2, 4, 5, 9, 10]) {
  const group = r.trips.filter(t => t.start === start), wins = group.filter(t => t.status === 'won').length;
  lines.push(`| ${group[0].species} | ${start}→${start + 1}→${start + 2} | ${group.length} | ${wins} (${percent(wins / group.length)}) | ${percent(group.reduce((n, t) => n + t.delivered, 0) / group.length)} |`);
}
lines.push('', '## Construction and bounded escape-check timings', '',
  'A separate 244-map structural test (seed 60261227) covers levels 1,3,5,6,10,11,15,16,20,21,30,50,100 in both modes. **244/244 generated and replayed successfully**, with no structural retries. Node 24 on this desktop, not real phone hardware. Timings include both generation and one escape-route replay; never difficulty simulations. Sample quantiles, not hardware guarantees.', '',
  '| Difficulty range / sample | Maps | Median | 95th percentile | Maximum |', '|:---|---:|---:|---:|---:|');
for (const [label, keep] of [['Sampled levels 1–15', r => r.difficulty <= 15], ['Level 30', r => r.difficulty === 30], ['Level 50', r => r.difficulty === 50], ['Level 100 (very small sample)', r => r.difficulty === 100]]) {
  const xs = stress.records.filter(keep).map(r => r.totalMs).sort((a, b) => a - b);
  lines.push(`| ${label} | ${xs.length} | ${xs[Math.ceil(xs.length * .5) - 1].toFixed(1)} ms | ${xs[Math.ceil(xs.length * .95) - 1].toFixed(1)} ms | ${xs.at(-1).toFixed(1)} ms |`);
}
lines.push('', '## Interpretation', '',
  '- Level identities and cheap viability are working; every seed retains the level’s density/population profile.',
  '- Difficulty is not reliably calibrated yet, especially Mouse. Both overly easy and overly hard seeds remain, and adjacent mean outcomes are not strictly ordered.',
  '- Next work should control local encounter geometry (cover, guarded food, escape loops and patrol intersections), rather than merely retuning aggregate terrain percentages. Use new holdout seeds after any distribution changes.',
  '- A sheltered edge route makes empty-handed escape intentionally easy. This is a design tradeoff; runtime integration and human playtesting are still pending.',
  '- No all-food feasibility guarantee, actual-phone latency result, new save format, escalating-trip settlement rule, or live rollout is claimed.', '',
  'Raw evidence: [Mouse](holdout-mouse.json), [Snake](holdout-snake.json), [structural/timing stress](stress.json). [Topology gallery](gallery.svg).');
await writeFile(root + 'report.md', lines.join('\n') + '\n');
