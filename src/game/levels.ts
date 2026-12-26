import type { Level, Point, Tile } from './types';

function makeLevel(
  id: string, name: string, subtitle: string, intro: string, rows: string[],
  routes: Point[][],
): Level {
  const width = 12;
  if (rows.length !== 16 || rows.some(row => row.length !== width)) throw new Error('Invalid map dimensions: ' + id + ' ' + rows.map((row, i) => i + ':' + row.length).join(' '));
  const level: Level = { id, name, subtitle, intro, width, height: rows.length, tiles: [], start: { x: -1, y: -1 }, exits: [], food: [], beetles: [], snakes: [] };
  let starts = 0;
  level.tiles = rows.map((row, y) => [...row].map((char, x): Tile => {
    if (!'#.gE@bsi'.includes(char)) throw new Error('Unknown map symbol');
    if (char === '@') { level.start = { x, y }; starts++; }
    if (char === 'E') level.exits.push({ x, y });
    if (char === 'b' || char === 's') level.food.push({ id: id + ':food:' + x + ',' + y, x, y, kind: char === 'b' ? 'berry' : 'seed' });
    if (char === 'i') level.beetles.push({ id: id + ':beetle:' + x + ',' + y, x, y });
    return char === '#' ? 'rock' : char === 'g' ? 'grass' : char === 'E' ? 'exit' : 'ground';
  }));
  if (starts !== 1 || !level.exits.length) throw new Error('Map needs a start and exits');
  level.snakes = routes.map((patrol, i) => {
    if (!patrol.length || patrol.some(p => !level.tiles[p.y]?.[p.x] || level.tiles[p.y][p.x] === 'rock' || level.tiles[p.y][p.x] === 'exit')) throw new Error('Invalid snake route: ' + id);
    return { id: id + ':snake:' + i, start: { ...patrol[0] }, patrol };
  });
  return level;
}

export const LEVELS: readonly Level[] = [
  makeLevel('hedgerow', 'The Hedgerow', 'A little farther from home.',
    'Follow the trail north. The berries off the path are tempting; the grass is your friend.', [
    '##E#########',
    '#..g...b...#',
    '#.s.##..g..#',
    '#.g.##.b...#',
    '#...g......#',
    '#.s..#.g...#',
    '#.g..#..b..#',
    '#....#.....#',
    '#..g...i...#',
    '#.s..##....#',
    '#.g..##.b..#',
    '#....g.....#',
    '#.s..g..i..#',
    '#.gg..b....#',
    '#.@g.......#',
    '############',
  ], [[{ x: 8, y: 4 }, { x: 9, y: 4 }, { x: 9, y: 7 }, { x: 7, y: 7 }]]),
  makeLevel('berry-patch', 'The Berry Patch', 'Two trails. Plenty of temptation.',
    'Both northern trail markers lead onward. Cross the open patch for richer pickings—or keep to the hedge.', [
    '##E######E##',
    '#..g....g..#',
    '#.s.##..b..#',
    '#.g.##..g..#',
    '#....b..i..#',
    '#.s..##....#',
    '#.g..##.bb.#',
    '#....g.....#',
    '#.s....g...#',
    '#.g.##..i..#',
    '#...##.bb..#',
    '#....g.....#',
    '#.s..##.g..#',
    '#.gg....b..#',
    '#.@g.......#',
    '############',
  ], [[{ x: 8, y: 6 }, { x: 9, y: 6 }, { x: 9, y: 10 }, { x: 7, y: 10 }]]),
  makeLevel('forest-edge', 'The Forest Edge', 'Little mouths are waiting.',
    'Home is beyond the northern trail. One more berry patch? Only you can decide.', [
    '##E#########',
    '#..g..b....#',
    '#.s.##.gb..#',
    '#.g.##.....#',
    '#....g..i..#',
    '#.s..##.b..#',
    '#.g..##.g..#',
    '#....g.....#',
    '#.s.###.bb.#',
    '#.g.###....#',
    '#....g..i..#',
    '#.s..##.b..#',
    '#.g..##.g..#',
    '#....b.....#',
    '#.@g.......#',
    '############',
  ], [
    [{ x: 9, y: 3 }, { x: 9, y: 5 }, { x: 7, y: 4 }],
    [{ x: 9, y: 10 }, { x: 9, y: 12 }, { x: 7, y: 10 }],
  ]),
];
