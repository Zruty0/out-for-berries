import type { Level, Point } from './types';

export const squareDistance = (a: Point, b: Point): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const key = (p: Point): string => p.x + ',' + p.y;
export const same = (a: Point, b: Point): boolean => a.x === b.x && a.y === b.y;
export const distance = (a: Point, b: Point): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const tileAt = (level: Level, p: Point) => level.tiles[p.y]?.[p.x];
export const passable = (level: Level, p: Point): boolean => !!tileAt(level, p) && tileAt(level, p) !== 'rock';
/** Only the immediately adjacent diagonal between two trees, never a longer corridor. */
export const treeCornerPeek=(level:Level,from:Point,to:Point):boolean=>Math.abs(to.x-from.x)===1&&Math.abs(to.y-from.y)===1
  &&tileAt(level,{x:to.x,y:from.y})==='tree'&&tileAt(level,{x:from.x,y:to.y})==='tree';
export const neighbors = (p: Point): Point[] => [{ x: p.x, y: p.y - 1 }, { x: p.x + 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x - 1, y: p.y }];
