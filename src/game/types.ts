export interface Point { x: number; y: number }
export type Facing = 'left' | 'right';
export interface FacingPoint extends Point { facing?: Facing }
export type Tile = 'ground' | 'grass' | 'rock' | 'exit' | 'tree';
export type Species = 'mouse' | 'snake' | 'squirrel' | 'fox' | 'owl' | 'rabbit' | 'raccoon' | 'deer' | 'bobcat' | 'hedgehog' | 'badger' | 'moose' | 'wolf' | 'bear' | 'falcon';
export type PredatorKind = 'snake' | 'raccoon' | 'fox' | 'owl' | 'wolf' | 'falcon' | 'badger' | 'bear';
export type TreeKind = 'oak' | 'pine' | 'birch';
export type FoodKind = 'berry' | 'seed' | 'beetle' | 'egg' | 'mouse' | 'lizard' | 'acorn' | 'mushroom' | 'squirrel' | 'snake' | 'shoots' | 'clover' | 'dandelion' | 'rabbit' | 'leaves' | 'earthworm' | 'caterpillar' | 'hedgehog' | 'twigs' | 'deer' | 'moose' | 'fox' | 'bobcat' | 'raccoon' | 'owl';
export interface Ambusher {
  ambush?: { start:number; end:number; discovered:boolean };
  ambushReadyTurn?: number;
}
export interface AnimalEffects {
  stunUntil?: number; recoverUntil?: number; dazeHitTurn?: number; fearUntil?: number;
  curlUntil?: number; curlReadyTurn?: number; captureAfter?: number;
}
export interface Prey extends FacingPoint, Ambusher, AnimalEffects {
  falconWatch?: Point;
  id: string; kind: 'mouse' | 'lizard' | 'squirrel' | 'snake' | 'rabbit' | 'hedgehog' | 'deer' | 'moose' | 'fox' | 'bobcat' | 'raccoon' | 'owl';
  vaultRest?: number;
  boundRest?: boolean;
  climbed?: boolean;
  roamTarget?: Point | null;
  roamRecent?: Point[];
}
export type ActorRole = 'predator' | 'prey' | 'beetle' | 'competitor';
export interface Quarry { id:string; actor:'prey'|'competitor'|'predator' }
export interface Competitor extends FacingPoint, Ambusher, AnimalEffects {
  id:string; kind:Species; climbed?:boolean; boundRest?:boolean; vaultRest?:number;
  roamTarget?:Point|null; roamRecent?:Point[];
}
export interface FoodReturn { id:string; kind:FoodKind; readyTurn:number }
export interface Food extends Point { id: string; kind: 'berry' | 'seed' | 'egg' | 'acorn' | 'mushroom' | 'shoots' | 'clover' | 'dandelion' | 'leaves' | 'earthworm' | 'caterpillar' | 'twigs' }
export interface Beetle extends FacingPoint, AnimalEffects { id: string }
export interface Snake extends FacingPoint, Ambusher, AnimalEffects {
  id: string;
  quarry?: Quarry;
  patrolIndex: number;
  lastSeen: Point | null;
  lastHeard?: Point | null;
  searchTurns: number;
  alert: boolean;
  heading?: Point;
  flightSteps?: number;
  braked?: boolean;
  flyOn?: number;
  reset?: boolean;
}
export interface Level {
  id: string;
  name: string;
  subtitle: string;
  intro: string;
  width: number;
  height: number;
  tiles: Tile[][];
  treeSpecies?: readonly [TreeKind, TreeKind];
  treeKinds?: Record<string, TreeKind>;
  start: Point;
  exits: Point[];
  food: Food[];
  foodValues?: Partial<Record<FoodKind,number>>;
  beetles: Beetle[];
  prey?: Prey[];
  competitors?: Competitor[];
  snakes: { id: string; start: Point; patrol: Point[]; kind?: PredatorKind }[];
}
export type Status = 'playing' | 'caught' | 'between' | 'won' | 'home-hungry';
export interface Hunger { reserve:number; entry:number; expense:number; overflow:number }
export interface Tally { berry: number; seed: number; beetle: number; egg?: number; mouse?: number; lizard?: number; acorn?: number; mushroom?: number; squirrel?: number; snake?: number; shoots?: number; clover?: number; dandelion?: number; rabbit?: number; leaves?: number; earthworm?: number; caterpillar?: number; hedgehog?: number; twigs?: number; deer?:number; moose?:number; fox?:number; bobcat?:number; raccoon?:number; owl?:number }
export interface Receipt { levelId: string; score: number; food: Tally; turns: number; hunger?:Hunger }
export interface GeneratedTrip { version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19; difficulty: number; seeds: number[] }
export type Star = 'bronze' | 'silver' | 'gold';
export interface GameState extends AnimalEffects {
  flight?: { heading:Point|null; steps:0|1|2 };
  curlCharge?: number;
  npcTurn?: number;
  hunger?: Hunger;
  deathCause?: 'starvation' | 'exhaustion';
  dazeReadyTurn?: number;
  dazed?: { id:string; actor:ActorRole; before:AnimalEffects };
  version: 1;
  trip?: GeneratedTrip;
  species?: Species;
  stillTurns?: number;
  boundRest?: boolean;
  vaultRest?: number;
  prey?: Prey[];
  competitors?: Competitor[];
  removedCompetitors?: string[];
  removedPredators?: string[];
  foodReturns?: FoodReturn[];
  preyReturns?: { id: string; kind: Prey['kind']; readyTurn: number }[];
  // Legacy names retained for v1 saves: mouse is the player; snakes are this mode's predators.
  levelIndex: number;
  status: Status;
  mouse: Point;
  facing?: Facing;
  hidden: boolean;
  climbed?: boolean;
  heard?: Point[]; // Legacy Listen saves only.
  distractReadyTurn?: number;
  distracted?: { id:string; actor:ActorRole };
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
  | { type:'fly'; dx:number; dy:number }
  | { type:'stop' }
  | { type: 'move'; dx: number; dy: number }
  | { type: 'pounce'; dx: number; dy: number }
  | { type: 'bound'; dx: number; dy: number }
  | { type: 'vault'; dx: number; dy: number }
  | { type: 'curl' | 'unroll' }
  | { type: 'daze' | 'charge'; id:string; actor:ActorRole }
  | { type: 'wait' }
  | { type: 'hide' }
  | { type: 'climb' }
  | { type: 'descend' }
  | { type: 'listen' } // Retired; rejected by the live engine.
  | { type: 'distract'; id:string; actor:ActorRole }
  | { type: 'swoop'; dx: number; dy: number }
  | { type: 'retry' }
  | { type: 'continue' };
export interface Transition { state: GameState; accepted: boolean }
