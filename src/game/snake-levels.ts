import type { Level, Point, Tile } from './types';

// Hand-authored 14 × 20 trails: quiet western exit route, risky hunting pockets to the east.
// m = mouse, l = lizard, o = egg. Grass beside rock corners makes a useful ambush.
function trail(id: string, name: string, rows: string[], routes: Point[][]): Level {
  if (rows.length !== 20 || rows.some(r => r.length !== 14)) throw new Error('Invalid snake map ' + id);
  const level: Level = { id, name, subtitle: 'Dinner for the little ones.', intro: 'The northern trail leads home. Wait or hide twice to ready a pounce; blue arrows show where prey will go.',
    width: 14, height: 20, tiles: [], start: { x: 2, y: 18 }, exits: [], food: [], beetles: [], prey: [], snakes: [] };
  let starts = 0;
  level.tiles = rows.map((row, y) => [...row].map((c, x): Tile => {
    if (!'#.gE@oml'.includes(c)) throw new Error('Invalid terrain');
    if (c === '@') { level.start = { x, y }; starts++; }
    if (c === 'E') level.exits.push({ x, y });
    if (c === 'o') level.food.push({ id: id + ':egg:' + x + ',' + y, kind: 'egg', x, y });
    if (c === 'm' || c === 'l') level.prey!.push({ id: id + ':prey:' + x + ',' + y, kind: c === 'm' ? 'mouse' : 'lizard', x, y });
    return c === '#' ? 'rock' : c === 'g' ? 'grass' : c === 'E' ? 'exit' : 'ground';
  }));
  if (starts !== 1 || !level.exits.length) throw new Error('Invalid trail');
  level.snakes = routes.map((patrol, i) => {
    if (!patrol.length || patrol.some(p => !level.tiles[p.y]?.[p.x] || ['rock', 'exit'].includes(level.tiles[p.y][p.x]))) throw new Error('Invalid raccoon patrol');
    return { id: id + ':raccoon:' + i, start: { ...patrol[0] }, patrol };
  });
  return level;
}
export const SNAKE_LEVELS: readonly Level[] = [
  trail('snake-hedge', 'The Long Hedge', [
    '##E###########',
    '#..g......o..#',
    '#..g.##..g...#',
    '#....##...m..#',
    '#..g....g....#',
    '#.....#..o...#',
    '#..g..#..g...#',
    '#.....#...l..#',
    '#..g.....##..#',
    '#.....g..##..#',
    '#..g..m......#',
    '#....##..g.o.#',
    '#..g.##......#',
    '#......g..l..#',
    '#..g...##....#',
    '#...o..##.g..#',
    '#..gg.m......#',
    '#..gg...l....#',
    '#.@g.........#',
    '##############',
  ], [[{ x: 10, y: 5 }, { x: 10, y: 2 }, { x: 11, y: 11 }, { x: 8, y: 9 }]]),
  trail('snake-clearing', 'The Sunlit Clearing', [
    '##E#######E###',
    '#..g....g....#',
    '#....##...o..#',
    '#..g.##.g....#',
    '#.......m....#',
    '#..g.....##..#',
    '#....g.l.##..#',
    '#....##......#',
    '#..g.##..o.g.#',
    '#......g.....#',
    '#..g.....##..#',
    '#....m...##..#',
    '#..g..##...l.#',
    '#.....##.g...#',
    '#..g......o..#',
    '#.....g......#',
    '#..gg..m.##..#',
    '#..g.l...##..#',
    '#.@g.........#',
    '##############',
  ], [[{ x: 10, y: 4 }, { x: 10, y: 2 }, { x: 9, y: 8 }, { x: 9, y: 14 }]]),
  trail('snake-roots', 'The Tangled Roots', [
    '##E###########',
    '#..g....o....#',
    '#....##..g...#',
    '#..g.##....m.#',
    '#......g.....#',
    '#..g..##..o..#',
    '#.....##.g...#',
    '#..g......l..#',
    '#....##......#',
    '#..g.##..o.g.#',
    '#.......m....#',
    '#..g...##....#',
    '#....g.##..l.#',
    '#..g......o..#',
    '#....##.g....#',
    '#..g.##......#',
    '#......m.##..#',
    '#..gg.l..##..#',
    '#.@g.........#',
    '##############',
  ], [
    [{ x: 10, y: 5 }, { x: 10, y: 3 }, { x: 8, y: 9 }],
    [{ x: 10, y: 13 }, { x: 11, y: 15 }, { x: 8, y: 15 }],
  ]),
];
