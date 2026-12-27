export interface Point { x: number; y: number }
export type Facing = 'left' | 'right';
export interface FacingPoint extends Point { facing?: Facing }
export type Tile = 'ground' | 'grass' | 'rock' | 'exit';
export type Species = 'mouse' | 'snake';
export type FoodKind = 'berry' | 'seed' | 'beetle' | 'egg' | 'mouse' | 'lizard';
export interface Prey extends FacingPoint {
  id: string; kind: 'mouse' | 'lizard';
  roamTarget?: Point | null;
  roamRecent?: Point[];
}
export interface Food extends Point { id: string; kind: 'berry' | 'seed' | 'egg' }
export interface Beetle extends FacingPoint { id: string }
export interface Snake extends FacingPoint {
  id: string;
  patrolIndex: number;
  lastSeen: Point | null;
  lastHeard?: Point | null;
  searchTurns: number;
  alert: boolean;
}
export interface Level {
  id: string;
  name: string;
  subtitle: string;
  intro: string;
  width: number;
  height: number;
  tiles: Tile[][];
  start: Point;
  exits: Point[];
  food: Food[];
  beetles: Beetle[];
  prey?: Prey[];
  snakes: { id: string; start: Point; patrol: Point[] }[];
}
export type Status = 'playing' | 'caught' | 'between' | 'won';
export interface Tally { berry: number; seed: number; beetle: number; egg?: number; mouse?: number; lizard?: number }
export interface Receipt { levelId: string; score: number; food: Tally; turns: number }
export interface GeneratedTrip { version: 1 | 2; difficulty: number; seeds: number[] }
export type Star = 'bronze' | 'silver' | 'gold';
export interface GameState {
  version: 1;
  trip?: GeneratedTrip;
  species?: Species;
  stillTurns?: number;
  prey?: Prey[];
  // Legacy names retained for v1 saves: mouse is the player; snakes are this mode's predators.
  levelIndex: number;
  status: Status;
  mouse: Point;
  facing?: Facing;
  hidden: boolean;
  turn: number;
  retries: number;
  food: Food[];
  beetles: Beetle[];
  snakes: Snake[];
  seen: string[];
  levelScore: number;
  tally: Tally;
  completed: Receipt[];
  message: string;
}
export type Action =
  | { type: 'move'; dx: number; dy: number }
  | { type: 'pounce'; dx: number; dy: number }
  | { type: 'wait' }
  | { type: 'hide' }
  | { type: 'retry' }
  | { type: 'continue' };
export interface Transition { state: GameState; accepted: boolean }
