import { planBearGrab,resolveBearGrab } from './bear-predator';
import { completionStar } from './awards';
import { playerFlights,resolvePlayerFlight,canStop } from './player-falcon';
export { canStop } from './player-falcon';
import { npcTurn } from './npc-cadence';
import { bearGrabbable } from './encounter-rules';
import { freshHunger, hungerProfile, nutrition, hungrySpecies, hungerLabel, refill, metabolize } from './hunger';
import { curlCharge, playerCurled, EFFECT_KEYS, beforeDaze, actor, canCurl, canStun, captureProtected, curled, expireEffects, fearStep, startCurl, stun, stunned, unroll } from './thicket-effects';
export { canCurl, curled } from './thicket-effects';
import { foodThreat, encounterState, planCompetitors as competitorPlans, moveCompetitors, predatorQuarry, quarryActor, removeQuarry, sheltered } from './competitors';
import { returnFood } from './food-return';
import type { Quarry } from './types';
import { interiorRock,tall,wolfRefuge } from './rock-rules';
import { npcKind } from './predator-kind';
import { queuePreyReturn, returnPrey } from './prey-return';
import { discoverSnakes, finishAmbush, planAmbush, playerDetects, rustleSquares, type AmbushPlan } from './snake-ambush';
import { huntPreySees, planHuntingPrey, planFalcons, moveFalcons, falconSees } from './woodland-hunting';
import { owlPassable } from './squirrel-predators';
import { moveSquirrelPredators, planSquirrelPredators, squirrelSees } from './squirrel-predators';
import { LEVELS } from './levels';
import { SNAKE_LEVELS } from './snake-levels';
import type { Action, Facing, GameState, GeneratedTrip, Level, Point, PredatorKind, Prey, Receipt, Snake, Species, Tally, Transition } from './types';
import { generatedLevels, CURRENT_TRIP_VERSION } from './generated';
import {usesFalconEnergy,falconEnergyRemaining,exhaustFalcon} from './falcon-energy';
import { settlement } from './scoring';
import { foodPoints, VALUES, FOOD_KINDS } from './food';
import { treeCornerPeek, squareDistance, key, same, distance, tileAt, passable, neighbors } from './geometry';
export { VALUES, FOOD_KINDS } from './food';
export { squareDistance, key, same, distance, tileAt, passable, neighbors } from './geometry';

export const SIGHT = 3;
export const isFalcon=(state:GameState):boolean=>state.species==='falcon';
export const isSnake = (state: GameState): boolean => state.species === 'snake';
export const isSquirrel = (state: GameState): boolean => state.species === 'squirrel';
export const isOwl = (state: GameState): boolean => state.species === 'owl';
export const isRabbit = (state: GameState): boolean => state.species === 'rabbit';
export const isRaccoon = (state:GameState):boolean => state.species==='raccoon';
export const isDeer=(state:GameState):boolean=>state.species==='deer';
export const isBobcat=(state:GameState):boolean=>state.species==='bobcat';
export const isFox = (state: GameState): boolean => state.species === 'fox';
export const sightRadius = (state: GameState): number => isFalcon(state)?4:isOwl(state) || (isSquirrel(state) && state.climbed) ? 5 : SIGHT;
export const predatorName = (state: GameState, animal?: Snake): string => animal ? npcKind(state,levelOf(state),animal.id) : isSquirrel(state)||isRabbit(state)?'fox':isFox(state)||isRaccoon(state)||isDeer(state)||isBobcat(state)?'wolf':isOwl(state)?'falcon':isSnake(state)?'raccoon':'snake';
export interface SnakePlan {
  unrollTarget?: { id:string; actor:'player'|'prey'|'competitor' };
  quarry?: Quarry;
  mealIds?: string[];
  ambush?: AmbushPlan;
  kind?: PredatorKind;
  targetSeen?: boolean;
  path?: Point[];
  danger?: Point[];
  arc?: Point[];
  heading?: Point;
  braking?: boolean;
  id: string;
  from: Point;
  to: Point | null;
  target: Point;
  seesMouse: boolean;
  resting: boolean;
  spotting: boolean;
}
export interface PreyPlan {
  falconWatch?:Point|null;
  fleeing?:boolean;
  observing?:boolean;
  ambush?: AmbushPlan;
  curl?:boolean;
  id: string; kind: 'beetle' | Prey['kind']; vaultRest?:number; boundRest?:boolean; path?: Point[]; climbed?: boolean; from: Point; to: Point | null; seesPlayer: boolean; resting: boolean;
  roamTarget?: Point | null;
}

/** Isolated catalogs use current rules by default. The explicit historical replay switch is
 * only for immutable pre-Ambush certificates, never default gameplay or fresh-trip validation. */
export function createEngine(catalog: Readonly<Record<'mouse' | 'snake', readonly Level[]> & Partial<Record<Species, readonly Level[]>>> = { mouse: LEVELS, snake: SNAKE_LEVELS }, replay: { historicalNpcSnakes?:boolean; historicalApex?:boolean; historicalPlaytest?:boolean } = {}) {
const levelsFor = (species: Species = 'mouse', trip?: GeneratedTrip): readonly Level[] => trip ? generatedLevels(species, trip) : catalog[species] ?? generatedLevels(species, { version:CURRENT_TRIP_VERSION, difficulty:1, seeds:[101,202,303] });
const levelOf = (state: GameState): Level => levelsFor(state.species, state.trip)[state.levelIndex];
const emptyTally = (): Tally => ({ berry: 0, seed: 0, beetle: 0 });
const legacyWolf=!!(replay.historicalApex||replay.historicalPlaytest);
const npcPaused=(s:GameState)=>!legacyWolf&&s.species==='wolf'&&(hungerLabel(s)==='Hungry'?s.turn%2===1:(s.turn+1)%6===0);

/** Supercover LOS, with only the immediate tree-corner diagonal exception. */
function lineOfSight(level: Level, from: Point, to: Point, throughRocks=false): boolean {
  if(!replay.historicalApex&&!replay.historicalNpcSnakes&&treeCornerPeek(level,from,to,!replay.historicalPlaytest))return true;
  const opaque=(p:Point)=>tileAt(level,p)==='tree'||!throughRocks&&tileAt(level,p)==='rock';
  let x = from.x, y = from.y;
  const dx = to.x - from.x, dy = to.y - from.y;
  const nx = Math.abs(dx), ny = Math.abs(dy);
  const sx = Math.sign(dx), sy = Math.sign(dy);
  let ix = 0, iy = 0;
  while (ix < nx || iy < ny) {
    const decision = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx;
    if (decision === 0) {
      if (opaque({ x: x + sx, y }) || opaque({ x, y: y + sy })) return false;
      x += sx; y += sy; ix++; iy++;
    } else if (decision < 0) { x += sx; ix++; }
    else { y += sy; iy++; }
    if (x === to.x && y === to.y) return true;
    if (opaque({ x, y })) return false;
  }
  return true;
}

function squeezePeek(state: GameState, p: Point): boolean {
  const dx=p.x-state.mouse.x,dy=p.y-state.mouse.y;
  if((state.species??'mouse')!=='mouse'||Math.abs(dx)!==1||Math.abs(dy)!==1)return false;
  const level=levelOf(state);
  return tileAt(level,{x:p.x,y:state.mouse.y})==='rock' && tileAt(level,{x:state.mouse.x,y:p.y})==='rock';
}
const flightChoices=(state:GameState)=>isFalcon(state)?playerFlights(state,levelOf(state),visibleTiles(state)):[];
function canMove(state:GameState,dx:number,dy:number):boolean {
  if(isFalcon(state))return false; // Falcon routes are explicit fly actions, never ordinary movement.
  if(state.species==='wolf')return !!wolfPath(state,dx,dy);
  const p={x:state.mouse.x+dx,y:state.mouse.y+dy};
  return !state.climbed && !playerCurled(state) && Number.isInteger(dx)&&Number.isInteger(dy)
    && (Math.abs(dx)+Math.abs(dy)===1||squeezePeek(state,p))&&playerPassable(state,p);
}
/** One visible neighboring cell. Hungry speed is a slower shared NPC cadence. */
function wolfPath(state:GameState,dx:number,dy:number):Point[]|null {
  if(state.species!=='wolf'||state.status!=='playing'||!Number.isInteger(dx)||!Number.isInteger(dy)||Math.max(Math.abs(dx),Math.abs(dy))!==1)return null;
  const path:Point[]=[],level=levelOf(state),limit=legacyWolf&&hungerLabel(state)==='Hungry'?2:1;
  const visible=replay.historicalApex?null:visibleTiles(state);
  let from=state.mouse;
  const corner=(p:Point)=>playerPassable(state,p)&&!state.snakes.some(a=>same(a,p));
  for(let i=0;i<limit;i++){
    const to={x:from.x+dx,y:from.y+dy};
    if(visible&&!visible.has(key(to))||!playerPassable(state,to)||dx&&dy&&(!corner({x:from.x+dx,y:from.y})||!corner({x:from.x,y:from.y+dy})))break;
    path.push(to);from=to;
    if(tileAt(level,to)==='exit'||state.snakes.some(a=>same(a,to)))break;
  }
  return path.length?path:null;
}
function visibleTiles(state: GameState): Set<string> {
  const level = levelOf(state), result = new Set<string>(), radius = sightRadius(state);
  for (let y = Math.max(0, state.mouse.y - radius); y <= Math.min(level.height - 1, state.mouse.y + radius); y++) {
    for (let x = Math.max(0, state.mouse.x - radius); x <= Math.min(level.width - 1, state.mouse.x + radius); x++) {
      const p = { x, y };
      if (isFalcon(state) || isOwl(state) || (isSquirrel(state) && state.climbed) || squeezePeek(state,p) || lineOfSight(level, state.mouse, p,tall(state,level))) result.add(key(p));
    }
  }
  // Only the player detects a concealed snake in any of the eight neighboring cells.
  for(const p of [...((state.species??'mouse')==='mouse'?state.snakes.filter(p=>npcKind(state,level,p.id)==='snake'):[]),...(state.prey??[]).filter(p=>p.kind==='snake'),...(state.competitors??[]).filter(p=>p.kind==='snake')])if(squareDistance(p,state.mouse)<=1)result.add(key(p));
  return result;
}
const visibleAnimal = (state:GameState,animal:Point & import('./types').Ambusher,visible=visibleTiles(state)):boolean => visible.has(key(animal))&&playerDetects(state,animal);
const rustles = (state:GameState):Point[] => rustleSquares(state,visibleTiles(state));
function reveal(state: GameState): void {
  state.seen = [...new Set([...state.seen, ...visibleTiles(state)])].sort();
}
function beginLevel(index: number, completed: Receipt[], retries: number, species: Species = 'mouse', trip?: GeneratedTrip, reserve?:number): GameState {
  const level = levelsFor(species, trip)[index];
  const state: GameState = {
    version: 1, levelIndex: index, status: 'playing', mouse: { ...level.start },
    hidden: false, turn: 0, retries, food: structuredClone(level.food),
    beetles: structuredClone(level.beetles),
    ...(level.competitors?{competitors:structuredClone(level.competitors)}:{}),
    snakes: level.snakes.map(s => ({ ...s.start, id: s.id, patrolIndex: 1 % s.patrol.length, lastSeen: null, searchTurns: 0, alert: false })),
    seen: [], levelScore: 0, tally: emptyTally(), completed: structuredClone(completed),
    message: level.intro,
    ...(trip ? { trip: structuredClone(trip) } : {}),
  };
  if(species==='falcon'){state.species=species;state.prey=structuredClone(level.prey??[]);state.flight={heading:null,steps:0};}
  if(species==='wolf'&&!legacyWolf)state.npcTurn=0;
  if(hungrySpecies(species))state.hunger=freshHunger(reserve??hungerProfile({...state,species}).initial);
  if (['hedgehog','badger','moose','wolf','bear'].includes(species)) {state.species=species;state.prey=structuredClone(level.prey??[]);}
  if (species === 'snake') { state.species = species; state.stillTurns = 0; state.prey = structuredClone(level.prey ?? []); state.tally = { ...emptyTally(), egg: 0, mouse: 0, lizard: 0 }; }
  if (species === 'deer') {state.species=species;state.vaultRest=0;state.tally={...emptyTally(),shoots:0,clover:0,leaves:0};}
  if (species === 'rabbit') { state.species=species;state.boundRest=false;state.tally={...emptyTally(),shoots:0,clover:0,dandelion:0}; }
  if (species === 'fox' || species === 'owl' || species === 'raccoon' || species === 'bobcat') { state.species=species; state.prey=structuredClone(level.prey??[]); }
  if (species === 'squirrel') { state.species = species; state.climbed = false; state.tally = { ...emptyTally(), acorn: 0, mushroom: 0 }; }
  if(species==='hedgehog'){state.curlCharge=3;state.message='Curl up for six turns. Recharge while uncurled.';}
  if(species==='fox')state.message='A feint, then a step. Distract one visible animal.';
  reveal(state);
  return state;
}
const newGame = (species: Species = 'mouse', trip?: GeneratedTrip): GameState => beginLevel(0, [], 0, species,
  trip ?? (['squirrel','fox','owl','rabbit','raccoon','deer','bobcat','hedgehog','badger','moose','wolf','bear','falcon'].includes(species) && !catalog[species] ? { version:CURRENT_TRIP_VERSION, difficulty:1, seeds:[101,202,303] } : undefined));
const totalScore = (state: GameState): number => {
  const result = settlement(state);
  return state.status === 'won'||state.status==='home-hungry' ? result.score : result.raw - result.expense - result.penalties;
};
const canHide = (state: GameState): boolean => state.status === 'playing' && (state.species === undefined || state.species === 'mouse' || isSnake(state)) && tileAt(levelOf(state), state.mouse) === 'grass';
const canClimb = (state: GameState): boolean => state.status === 'playing' && (isSquirrel(state)||isRaccoon(state)) && !state.climbed && tileAt(levelOf(state),state.mouse) === 'tree';

/** One shortest-path step. The fixed neighbor order makes replays deterministic. */
function pathStep(level: Level, start: Point, target: Point, blocked: Set<string> = new Set()): Point | null {
  if (same(start, target)) return null;
  const queue = [{ p: start, first: null as Point | null }];
  const visited = new Set([key(start)]);
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    for (const p of neighbors(current.p)) {
      if (!passable(level, p) || visited.has(key(p)) || blocked.has(key(p))) continue;
      const first = current.first ?? p;
      if (same(p, target)) return first;
      visited.add(key(p)); queue.push({ p, first });
    }
  }
  return null;
}
function catchMouse(state: GameState): void {
  state.status = 'caught'; state.hidden = false;
  state.message = 'Caught in the open. Retry this trail; your earlier trails are safe.';
}
function snakeSeesMouse(state: GameState, snake: Snake, level=levelOf(state)): boolean {
  const kind=npcKind(state,level,snake.id);
  if(isSnake(state)&&state.hidden&&squareDistance(snake,state.mouse)>=3)return false;
  if(kind==='falcon')return falconSees(state,snake,level);
  if(kind==='fox'||kind==='owl')return squirrelSees(state,snake,level,lineOfSight);
  const observed = snake.lastSeen !== null && same(snake.lastSeen, state.mouse);
  const near = kind==='bear'?squareDistance(snake,state.mouse)<=3:kind==='raccoon' ? squareDistance(snake, state.mouse) <= 3 : distance(snake, state.mouse) <= 4;
  return near && lineOfSight(level, snake, state.mouse,kind==='bear') && (!state.hidden || observed);
}
/** Shared by the preview and execution. Plans commit BEFORE the player's next action.
 * Simulate snake reservations in execution order so arrows cannot promise colliding moves.
 * Derived from the existing save, so old v1 saves remain usable with no migration.
 */
function basePlanSnakes(state: GameState,ignorePlayerId?:string,avoidHeading?:Point): SnakePlan[] {
  if (state.status !== 'playing') return [];
  if((state.trip?.version??0)>=8||levelOf(state).id.startsWith('wildlife-v8-')){
    const projected=structuredClone(state),level=levelOf(state),plans:SnakePlan[]=[];
    for(const animal of projected.snakes){
      const kind=npcKind(state,level,animal.id);
      const plan=planPredator(projected,animal,kind,ignorePlayerId,avoidHeading);
      plans.push(plan);if(plan.to)Object.assign(animal,plan.to);
    }
    return plans;
  }
  if (isOwl(state)) return planFalcons(state,levelOf(state));
  if (isSquirrel(state) || isRabbit(state)) return planSquirrelPredators(state,levelOf(state),lineOfSight);
  return planGroundPredators(state,undefined,ignorePlayerId);
}
const curlRefuge=(state:GameState,kind:PredatorKind,turn=state.turn)=>state.species==='hedgehog'&&curled(state,turn)&&kind!=='fox'&&kind!=='badger';
function planPredator(state:GameState,animal:Snake,kind:PredatorKind,ignorePlayerId?:string,avoidHeading?:Point):SnakePlan {
  const level=levelOf(state);
  if(curlRefuge(state,kind))ignorePlayerId=animal.id;
  const native=(s:GameState,ignore=ignorePlayerId)=>(kind==='falcon'?planFalcons(s,level,animal.id,ignore,avoidHeading)
    :kind==='fox'||kind==='owl'?planSquirrelPredators(s,level,lineOfSight,animal.id,ignore)
    :planGroundPredators(s,animal.id,ignore,level))[0];
  if(!encounterState(state)||kind==='falcon')return native(state);
  const candidates=predatorQuarry(state,level,animal.id,lineOfSight);
  const playerSeen=animal.id!==ignorePlayerId&&!curlRefuge(state,kind)&&!(kind==='wolf'&&wolfRefuge(state,level))&&snakeSeesMouse(state,animal);
  candidates.sort((a,b)=>Number(b.ref.id===animal.quarry?.id)-Number(a.ref.id===animal.quarry?.id)||distance(animal,a.animal)-distance(animal,b.animal));
  const target=candidates.find(p=>p.ref.id===animal.quarry?.id||!playerSeen||distance(animal,p.animal)<distance(animal,state.mouse));
  if(!target&&!animal.quarry)return native(state);
  // Planners clone their moving actors; immutable food/seen arrays need not be copied per hunter.
  const proxy={...state,snakes:state.snakes.map(p=>({...p}))},hunter=proxy.snakes.find(p=>p.id===animal.id)!;
  if(!target){if(hunter.quarry){delete hunter.quarry;hunter.lastSeen=null;hunter.searchTurns=0;}return native(proxy);}
  proxy.mouse={x:target.animal.x,y:target.animal.y};proxy.species=target.kind as Species;proxy.climbed=target.climbed;proxy.hidden=false;
  // The projected victim owns its protection; the player's Curl must not shelter another animal.
  for(const field of EFFECT_KEYS){delete proxy[field];if(target.animal[field]!==undefined)proxy[field]=target.animal[field];}
  proxy.competitors=proxy.competitors!.filter(p=>p.id!==target.ref.id);
  proxy.prey=proxy.prey?.filter(p=>p.id!==target.ref.id);proxy.snakes=proxy.snakes.filter(p=>p.id!==target.ref.id);
  if(animal.quarry?.id!==target.ref.id){hunter.lastSeen=null;hunter.lastHeard=null;}
  const plan=native(proxy,'');return {...plan,quarry:target.ref,seesMouse:playerSeen};
}
function planGroundPredators(state:GameState,onlyId?:string,ignorePlayerId?:string,level=levelOf(state)):SnakePlan[]{
  const snakes = structuredClone(state.snakes), plans: SnakePlan[] = [];
  for (const snake of snakes.filter(s=>!onlyId||s.id===onlyId)) {
    const seesMouse = snake.id!==ignorePlayerId&&snakeSeesMouse(state, snake, level);
    const definition = level.snakes.find(s => s.id === snake.id)!;
    const npcSnake=npcKind(state,level,snake.id)==='snake'&&!replay.historicalNpcSnakes;
    const ambush=npcSnake?planAmbush(state,level,snake,seesMouse?[{...state.mouse,id:'player'}]:[]):null;
    const resting = (npcTurn(state) + 1) % (npcSnake?2:npcKind(state,level,snake.id)==='bear'?3:4) === 0;
    const refuge=wolfRefuge(state,level)&&npcKind(state,level,snake.id)==='wolf'||curlRefuge(state,npcKind(state,level,snake.id));
    const spotting = seesMouse && !refuge && snake.lastSeen === null;
    // A protected tree may itself be a patrol waypoint. Skip it, and never path through its occupant.
    const patrol = refuge ? [...definition.patrol.slice(snake.patrolIndex),...definition.patrol.slice(0,snake.patrolIndex)].find(p=>!same(p,state.mouse)) ?? snake : definition.patrol[snake.patrolIndex];
    const target = snake.id===ignorePlayerId || refuge ? patrol : seesMouse ? state.mouse : snake.lastSeen ?? snake.lastHeard ?? patrol;
    const blocked = new Set([...snakes.filter(s => s.id !== snake.id), ...state.competitors??[], ...state.beetles, ...(state.prey ?? []), ...level.exits,...(refuge?[state.mouse]:[])].map(key));
    const to = ambush ? ambush.action==='strike'&&!blocked.has(key(ambush.target!))?ambush.target!:null : resting || spotting ? null : pathStep(level, snake, target, blocked);
    plans.push({ ...(ambush?{ambush}:{}), id: snake.id, ...(definition.kind ? {kind:definition.kind} : {}), from: { x: snake.x, y: snake.y }, to, target: { ...target }, seesMouse, resting:ambush?ambush.action!=='strike':resting, spotting:ambush?false:spotting });
    if (to) { snake.x = to.x; snake.y = to.y; }
  }
  return plans;
}
function faceMovement(animal: { facing?: Facing }, from: Point, to: Point): void {
  if (to.x !== from.x) animal.facing = to.x < from.x ? 'left' : 'right';
}
function moveSnakes(state: GameState, plans: SnakePlan[], seenPredators: ReadonlySet<string>): void {
  if((state.trip?.version??0)>=8||levelOf(state).id.startsWith('wildlife-v8-')){
    for(const source of plans){
      if(!state.snakes.some(p=>p.id===source.id))continue;
      const plan=structuredClone(source);
      const kind=npcKind(state,levelOf(state),plan.id);
      const hunter=state.snakes.find(p=>p.id===plan.id)!;
      if((hunter.stunUntil??0)>=state.turn)continue;
      if(hunter.quarry&&!plan.quarry){delete hunter.quarry;hunter.lastSeen=null;hunter.lastHeard=null;hunter.searchTurns=0;}
      if(plan.unrollTarget){
        const ref=plan.unrollTarget,victim=ref.actor==='player'?state:actor(state,ref.id,ref.actor);
        if(victim&&curled(victim,state.turn-1)&&(ref.actor!=='player'||seenPredators.has(plan.id)))unroll(victim,state.turn-1);
        continue;
      }
      if(plan.to&&same(plan.to,state.mouse)&&captureProtected(state,state.turn-1)){plan.to=null;plan.path=[];}
      if(encounterState(state)&&kind!=='falcon'){
        const victim=plan.quarry?quarryActor(state,plan.quarry):undefined;
        if(plan.quarry&&!victim){plan.to=null;plan.path=[];}
        if(plan.to){
          const occupant=[...state.competitors??[],...state.prey??[],...state.beetles,...state.snakes.filter(p=>p.id!==plan.id)].find(p=>same(p,plan.to!));
          if(occupant){
            const victimKind='kind'in occupant?String(occupant.kind):npcKind(state,levelOf(state),occupant.id);
            if(victim?.id===occupant.id&&!captureProtected(occupant,state.turn-1)&&!sheltered(levelOf(state),{...occupant,kind:victimKind},kind))removeQuarry(state,plan.quarry!);
            else{plan.to=null;plan.path=[];}
          }
        }
      }
      if(kind==='falcon')moveFalcons(state,levelOf(state),[plan],seenPredators);
      else if(kind==='fox'||kind==='owl')moveSquirrelPredators(state,[plan],levelOf(state),lineOfSight,seenPredators);
      else moveGroundPredators(state,[plan],seenPredators);
      if(curlRefuge(state,kind,state.turn-1)){hunter.lastSeen=null;hunter.lastHeard=null;hunter.searchTurns=0;hunter.alert=false;delete hunter.quarry;}
      if(encounterState(state)&&kind!=='falcon'){
        const hunter=state.snakes.find(p=>p.id===plan.id)!;
        if(plan.quarry&&quarryActor(state,plan.quarry)){hunter.quarry=plan.quarry;hunter.lastSeen={...plan.target};hunter.searchTurns=4;}
        else if(hunter.quarry||plan.quarry){delete hunter.quarry;hunter.lastSeen=null;hunter.searchTurns=0;}
      }
      if(state.status!=='playing')break;
    }return;
  }
  if (isOwl(state)) { moveFalcons(state,levelOf(state),plans,seenPredators); return; }
  if (isSquirrel(state) || isRabbit(state)) { moveSquirrelPredators(state,plans,levelOf(state),lineOfSight,seenPredators); return; }
  moveGroundPredators(state,plans,seenPredators);
}
function moveGroundPredators(state:GameState,plans:SnakePlan[],seenPredators:ReadonlySet<string>):void{
  const level = levelOf(state);
  for (const snake of state.snakes) {
    const raccoon=npcKind(state,level,snake.id)==='raccoon';
    const plan = plans.find(p => p.id === snake.id);if(!plan)continue;
    const wasHunting = snake.lastSeen !== null;
    finishAmbush(state,snake,plan.ambush);
    if (plan.seesMouse) { snake.lastSeen = { ...plan.target }; snake.lastHeard = null; snake.searchTurns = raccoon ? 2 : 4; }
    const refuge=wolfRefuge(state,level)&&npcKind(state,level,snake.id)==='wolf'||curlRefuge(state,npcKind(state,level,snake.id),state.turn-1);
    const surprise = !!plan.to && same(plan.to,state.mouse) && (!seenPredators.has(snake.id)||refuge);
    if (plan.to && !surprise && !state.snakes.some(other=>other.id!==snake.id&&same(other,plan.to!))) {
      faceMovement(snake, snake, plan.to); snake.x = plan.to.x; snake.y = plan.to.y;
    }
    if (same(snake, state.mouse) && seenPredators.has(snake.id)) { catchMouse(state); return; }
    if(npcKind(state,level,snake.id)==='bear'&&!replay.historicalApex&&!replay.historicalPlaytest){
      resolveBearGrab(state,level,plan,seenPredators);if(state.status!=='playing')return;
    }
    const sniffed = raccoon && plan.resting && state.hidden && squareDistance(snake, state.mouse) === 1
      && lineOfSight(level, snake, state.mouse);
    const detects = sniffed || snakeSeesMouse(state, snake);
    snake.alert = detects;
    if(refuge){
      snake.lastSeen=null;snake.lastHeard=null;snake.searchTurns=0;
      const def=level.snakes.find(p=>p.id===snake.id)!;
      const reached=def.patrol.findIndex(p=>same(snake,p));
      if(reached>=0)snake.patrolIndex=(reached+1)%def.patrol.length;
      continue;
    }
    if (detects) {
      snake.lastSeen = { ...state.mouse }; snake.lastHeard = null; snake.searchTurns = raccoon ? 2 : 4;
      if (sniffed) state.message = 'A raccoon sniffs out your hiding place! Its red arrow shows the next step.';
      else if (!wasHunting) state.message = 'A ' + predatorName(state,snake) + ' spots you! Its red arrow shows the next step.';
    } else if (snake.lastSeen || snake.lastHeard) {
      const target = snake.lastSeen ?? snake.lastHeard!;
      if (raccoon) {
        // Travel to the last known location, then spend two turns searching. Never track a hidden position.
        if (!plan.resting && (same(snake, target) || !plan.to)) snake.searchTurns--;
        if (snake.searchTurns <= 0) { snake.lastSeen = null; snake.lastHeard = null; snake.searchTurns = 0; }
      } else {
        if (!plan.resting) snake.searchTurns--;
        if (same(snake, target) || snake.searchTurns <= 0) { snake.lastSeen = null; snake.searchTurns = 0; }
      }
    } else {
      const definition = level.snakes.find(s => s.id === snake.id)!;
      if (same(snake, plan.target)) snake.patrolIndex = (snake.patrolIndex + 1) % definition.patrol.length;
    }
    if (surprise) state.message = 'A ' + predatorName(state,snake) + ' stops short.';
  }
}
/** Keep a destination across turns. Prefer fresh ground, never a hidden player's location. */
function mouseRoam(state: GameState, prey: Prey, blocked: Set<string>): { to: Point | null; target: Point | null } {
  const level = levelOf(state);
  if (prey.roamTarget && !same(prey, prey.roamTarget)) {
    const to = pathStep(level, prey, prey.roamTarget, blocked);
    if (to) return { to, target: { ...prey.roamTarget } };
  }
  const queue: { p: Point; first: Point | null; steps: number }[] = [{ p: { x: prey.x, y: prey.y }, first: null, steps: 0 }];
  const visited = new Set([key(prey)]);
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    if (current.steps >= 8) continue;
    for (const p of neighbors(current.p)) {
      if (!passable(level, p) || blocked.has(key(p)) || visited.has(key(p))) continue;
      visited.add(key(p)); queue.push({ p, first: current.first ?? p, steps: current.steps + 1 });
    }
  }
  const farthest = queue.at(-1)!.steps;
  const candidates = queue.filter(c => c.steps >= Math.min(4, farthest) && c.first);
  if (!candidates.length) return { to: null, target: null };
  const visits = (p: Point): number => (prey.roamRecent ?? []).reduce((n, old, i) => n + (same(old, p) ? i + 1 : 0), 0);
  const cost = (c: typeof candidates[number]): number => visits(c.p) * 4 + visits(c.first!);
  const minimum = Math.min(...candidates.map(cost)), fresh = candidates.filter(c => cost(c) === minimum);
  let seed = state.turn + (state.trip ? 0 : state.levelIndex) * 31; // Generated maps retain their individually calibrated replay.
  for (const char of prey.id) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0;
  const choice = fresh[seed % fresh.length];
  return { to: choice.first, target: choice.p };
}
function preySeesPlayer(state: GameState, prey: Point & { kind?: string; climbed?: boolean }): boolean {
  if (isFalcon(state) || hungrySpecies(state.species) || isFox(state) || isOwl(state) || isRaccoon(state) || isBobcat(state) || state.species==='badger') return huntPreySees(state,prey as Prey,levelOf(state),lineOfSight);
  if (prey.kind === 'beetle' || state.hidden || !lineOfSight(levelOf(state), prey, state.mouse)) return false;
  return prey.kind === 'mouse' ? squareDistance(prey, state.mouse) <= 2
    : prey.kind === 'lizard' ? squareDistance(prey, state.mouse) <= 1 : false;
}
/** Prey commit before input, but stop if the player's new position blocks that step. */
function basePlanPrey(state: GameState, predators = basePlanSnakes(state),ignorePlayerId?:string): PreyPlan[] {
  if (state.status !== 'playing') return [];
  if (isFalcon(state) || hungrySpecies(state.species) || isFox(state) || isOwl(state) || isRaccoon(state) || isBobcat(state) || state.species==='badger') return planHuntingPrey(state,levelOf(state),lineOfSight,predators,ignorePlayerId,legacyWolf);
  const level = levelOf(state);
  const animals = [...state.beetles.map(b => ({ ...b, kind: 'beetle' as const })), ...(state.prey ?? []).map(p => ({ ...p }))];
  const plans: PreyPlan[] = [];
  for (let i = 0; i < animals.length; i++) {
    const prey = animals[i], from = { x: prey.x, y: prey.y };
    const seesPlayer = preySeesPlayer(state, prey);
    const fleeFrom=foodThreat(state,level,prey,lineOfSight)??(seesPlayer?state.mouse:undefined);
    const resting = prey.kind === 'lizard' ? (state.turn + 1) % 3 === 0 : prey.kind === 'beetle' && (state.turn + 1) % 2 === 0;
    const blocked = new Set([...state.snakes, ...state.competitors??[], ...predators.flatMap(p => p.to ? [p.to] : []),
      ...animals.filter(a => a.id !== prey.id), ...level.exits, state.mouse].map(key));
    const options = neighbors(prey).filter(p => passable(level, p) && !blocked.has(key(p)));
    let to: Point | null = null, roamTarget: Point | null = null;
    if (!resting && options.length) {
      if (fleeFrom) {
        options.sort((a, b) => distance(b, fleeFrom) - distance(a, fleeFrom));
        if (distance(options[0], fleeFrom) > distance(prey, fleeFrom)) to = options[0];
      } else if (prey.kind === 'mouse') {
        const roam = mouseRoam(state, prey, blocked); to = roam.to; roamTarget = roam.target;
      } else to = options[(state.turn + 1 + i) % options.length];
    }
    plans.push({ id: prey.id, kind: prey.kind, from, to, seesPlayer, resting, ...(prey.kind === 'mouse' ? { roamTarget } : {}) });
    if (to) { prey.x = to.x; prey.y = to.y; }
  }
  return plans;
}
/** Persist the chosen identity, not arbitrary executable paths. Saved state reproduces the override. */
const canDistract=(state:GameState):boolean=>isFox(state)&&state.status==='playing'&&state.turn>=(state.distractReadyTurn??0);
function animalTargets(state:GameState){
  if(state.status!=='playing')return [];
  const visible=visibleTiles(state);
  return [...(state.competitors??[]).map(p=>({...p,actor:'competitor' as const,name:p.kind})),...state.snakes.map(p=>({...p,actor:'predator' as const,name:npcKind(state,levelOf(state),p.id)})),
    ...(state.prey??[]).map(p=>({...p,actor:'prey' as const,name:p.kind})),...state.beetles.map(p=>({...p,actor:'beetle' as const,name:'beetle'}))]
    .filter(p=>visibleAnimal(state,p,visible));
}
const distractTargets=(state:GameState)=>isFox(state)?animalTargets(state):[];
const canDaze=(state:GameState):boolean=>state.species==='badger'&&state.status==='playing'&&state.turn>=(state.dazeReadyTurn??0);
const dazeTargets=(state:GameState)=>canDaze(state)?animalTargets(state).filter(p=>distance(p,state.mouse)===1&&canStun(p,state.turn)):[];
function chargeTargets(state:GameState){
  if(state.species!=='moose'||state.status!=='playing')return [];
  const level=levelOf(state);
  return animalTargets(state).filter(p=>{
    const d=distance(p,state.mouse),dx=Math.sign(p.x-state.mouse.x),dy=Math.sign(p.y-state.mouse.y);
    if((dx!==0&&dy!==0)||d<1||d>2||!passable(level,p)||('climbed'in p&&p.climbed)||!canStun(p,state.turn))return false;
    const approach={x:state.mouse.x+dx,y:state.mouse.y+dy};
    return d===1||passable(level,approach)&&tileAt(level,approach)!=='exit'&&![...state.snakes,...state.prey??[],...state.beetles,...state.competitors??[]].some(a=>same(a,approach));
  });
}
const heading=(plan:PreyPlan|SnakePlan):Point|null=>{
  const to=plan.path?.[0]??plan.to;return to?{x:Math.sign(to.x-plan.from.x),y:Math.sign(to.y-plan.from.y)}:null;
};
function distractedPlans(state:GameState):{predators:SnakePlan[];prey:PreyPlan[]}{
  const predators=basePlanSnakes(state),prey=basePlanPrey(state,predators),d=state.distracted;
  if(!d||d.actor==='competitor')return {predators,prey};
  const original=(d.actor==='predator'?predators:prey).find(p=>p.id===d.id);if(!original)return {predators,prey};
  const oldHeading=heading(original),level=levelOf(state);
  const changed=d.actor==='predator'?basePlanSnakes(state,d.id,oldHeading??undefined).find(p=>p.id===d.id)!
    :basePlanPrey(state,predators,d.id).find(p=>p.id===d.id)!;
  const otherPlans=[...predators.filter(p=>d.actor!=='predator'||p.id!==d.id),...prey.filter(p=>d.actor==='predator'||p.id!==d.id)];
  // Other intentions stay committed. Candidate reroutes respect their current cells and reserved routes.
  const blocked=new Set([...otherPlans.flatMap(p=>[p.from,...(p.path??(p.to?[p.to]:[]))]),...state.competitors??[]].map(key));
  if(d.actor!=='predator')blocked.add(key(state.mouse));
  if(changed.kind!=='falcon'){
    const animal=state.prey?.find(p=>p.id===d.id);
    const allowed=d.actor==='predator'?!changed.resting&&!changed.ambush
      :!changed.ambush&&!animal?.climbed&&!(changed as PreyPlan).climbed
        &&(changed.kind!=='beetle'||(state.turn+1)%2!==0)&&(changed.kind!=='lizard'||(state.turn+1)%3!==0)&&(changed.kind!=='snake'||(state.turn+1)%2!==0);
    if(allowed){
      const threat=changed.kind==='mouse'?(state.prey??[]).filter(p=>p.kind==='snake'&&!p.ambush&&squareDistance(p,changed.from)<=2&&lineOfSight(level,p,changed.from)).sort((a,b)=>distance(a,changed.from)-distance(b,changed.from))[0]:undefined;
      const options=neighbors(changed.from).filter(p=>(changed.kind==='owl'?owlPassable(level,p):passable(level,p))&&tileAt(level,p)!=='exit'&&!blocked.has(key(p))&&(!threat||distance(p,threat)>distance(changed.from,threat)));
      const alternatives=options.filter(p=>!oldHeading||!same({x:p.x-changed.from.x,y:p.y-changed.from.y},oldHeading));
      const choice=changed.to&&alternatives.some(p=>same(p,changed.to!))?changed.to:alternatives[0]
        ??(changed.to&&options.some(p=>same(p,changed.to!))?changed.to:options[0])??null;
      changed.to=choice;changed.path=choice?[choice]:[];
      if(d.actor!=='predator')(changed as PreyPlan).resting=!choice;
    }
  }
  // The target can stop/descend instead of vacating its old cell. Cancel conflicting commitments, never retarget them.
  const held=new Set([changed.to??changed.from,...(changed.path??[])].map(key));
  for(const plan of otherPlans){
    // Existing predation is not an occupancy conflict: Distract grants no protection from other hunters.
    if(d.actor==='prey'&&(plan.kind==='falcon'||'quarry'in plan&&plan.quarry?.id===d.id||'seesPlayer'in plan&&plan.ambush?.victimId===d.id))continue;
    const path=plan.path??(plan.to?[plan.to]:[]),collision=path.findIndex(p=>held.has(key(p)));
    if(collision>=0){
      // A cancelled Falcon pass holds its momentum; it must not invent a new destination arc.
      plan.path=plan.kind==='falcon'?[]:path.slice(0,collision);plan.to=plan.path.at(-1)??null;
      if('seesMouse'in plan){plan.danger=plan.path;plan.arc=[];plan.braking=false;}
    }
  }
  if(d.actor==='predator')predators[predators.findIndex(p=>p.id===d.id)]=changed as SnakePlan;
  else prey[prey.findIndex(p=>p.id===d.id)]=changed as PreyPlan;
  return {predators,prey};
}
function baseCompetitors(state:GameState,predators=planSnakes(state)){
  const level=levelOf(state),routes=(plans:SnakePlan[])=>plans.flatMap(p=>p.path??(p.to?[p.to]:[]));
  if(!state.distracted)return competitorPlans(state,level,lineOfSight,routes(predators),replay.historicalApex);
  const base=structuredClone(state);delete base.distracted;
  const committedPredators=basePlanSnakes(base),plans=competitorPlans(base,level,lineOfSight,routes(committedPredators),replay.historicalApex);
  const d=state.distracted;
  if(d.actor==='competitor'){
    const others=plans.filter(p=>p.id!==d.id);
    const reserved=[...routes(committedPredators),...others.flatMap(p=>[p.from,...p.path]),...basePlanPrey(base,committedPredators).flatMap(p=>p.path??(p.to?[p.to]:[]))];
    const changed=competitorPlans(state,level,lineOfSight,reserved,replay.historicalApex).find(p=>p.id===d.id);
    if(changed)plans[plans.findIndex(p=>p.id===d.id)]=changed;
  }
  // Feints can stop conflicting commitments, never give unrelated rivals a fresh target.
  const held=new Set(routes(predators).map(key));
  for(const p of plans){
    const collision=p.path.findIndex(q=>held.has(key(q)));
    if(collision>=0){p.path=p.path.slice(0,collision);p.to=p.path.at(-1)??null;}
    for(const q of [p.to??p.from,...p.path])held.add(key(q));
  }
  return plans;
}
function controlled<T extends {id:string;to:Point|null;path?:Point[]}>(state:GameState,plans:T[],role:import('./types').ActorRole):T[]{
  return plans.map(source=>{
    const a=actor(state,source.id,role);if(!a)return source;
    const plan={...source};
    if(stunned(a,state.turn)||curled(a,state.turn)){plan.to=null;plan.path=[];Object.assign(plan,{ambush:undefined,danger:[],arc:[],meals:[]});}
    else if((a.fearUntil??0)>state.turn){plan.to=('resting'in source&&source.resting)||role==='competitor'&&'kind'in a&&(['owl','raccoon'].includes(String(a.kind))&&(state.turn+1)%4===0||a.kind==='snake'&&(state.turn+1)%2===0)?null:fearStep(state,levelOf(state),a);plan.path=plan.to?[plan.to]:[];Object.assign(plan,{ambush:undefined,danger:[],arc:[],meals:[],foodTarget:undefined,quarry:undefined});}
    return plan;
  });
}
function planSnakes(state:GameState):SnakePlan[]{
  if(npcPaused(state))return state.snakes.map(a=>({id:a.id,kind:npcKind(state,levelOf(state),a.id),from:{x:a.x,y:a.y},to:null,target:{...state.mouse},seesMouse:snakeSeesMouse(state,a),resting:true,spotting:false}));
  return controlled(state,state.distracted?distractedPlans(state).predators:basePlanSnakes(beforeDaze(state)),'predator').map(plan=>{
    const hunter=state.snakes.find(a=>a.id===plan.id)!;
    const protectedQuarry=plan.quarry&&quarryActor(state,plan.quarry);
    if(plan.to&&(same(plan.to,state.mouse)&&captureProtected(state,state.turn)||protectedQuarry&&same(plan.to,protectedQuarry)&&captureProtected(protectedQuarry,state.turn))){plan.to=null;plan.path=[];}
    if(npcKind(state,levelOf(state),plan.id)==='bear'&&!replay.historicalApex&&!replay.historicalPlaytest)return planBearGrab(state,levelOf(state),plan);
    if(npcKind(state,levelOf(state),plan.id)!=='badger'||stunned(hunter,state.turn))return plan;
    const target=plan.quarry?quarryActor(state,plan.quarry):state.species==='hedgehog'?state:undefined;
    const at=target===state?state.mouse:target as Point|undefined;
    if(target&&at&&curled(target,state.turn)&&distance(hunter,at)===1)return {...plan,to:null,path:[],unrollTarget:{id:plan.quarry?.id??'player',actor:plan.quarry?.actor==='competitor'?'competitor':plan.quarry?'prey':'player'}};
    return plan;
  });
}
function planPrey(state:GameState,predators=planSnakes(state)):PreyPlan[]{
  if(npcPaused(state))return [...state.prey??[],...state.beetles.map(a=>({...a,kind:'beetle' as const}))].map(a=>({id:a.id,kind:a.kind,from:{x:a.x,y:a.y},to:null,path:[],seesPlayer:a.kind!=='beetle'&&huntPreySees(state,a as Prey,levelOf(state),lineOfSight),resting:true}));
  const committed=beforeDaze(state);
  return controlled(state,state.distracted?distractedPlans(state).prey:basePlanPrey(committed,state.dazed?basePlanSnakes(committed):predators),'prey').map(plan=>{
    const a=state.prey?.find(p=>p.id===plan.id);
    return a?.kind==='hedgehog'&&!stunned(a,state.turn)&&!curled(a,state.turn)&&state.turn>=(a.curlReadyTurn??0)&&(plan.seesPlayer||foodThreat(state,levelOf(state),a,lineOfSight))?{...plan,to:null,path:[],curl:true}:plan;
  }).map(p=>state.beetles.some(b=>b.id===p.id)?controlled(state,[p],'beetle')[0]:p);
}
function planCompetitors(state:GameState,predators=planSnakes(state)){
  if(npcPaused(state))return baseCompetitors(state,[]).map(p=>({...p,to:null,path:[],meals:[],curl:false}));
  const committed=beforeDaze(state);
  return controlled(state,baseCompetitors(committed,state.dazed?basePlanSnakes(committed):predators),'competitor').map(plan=>{
    const a=state.competitors!.find(p=>p.id===plan.id)!;
    const threat=foodThreat(state,levelOf(state),a,lineOfSight);
    const curledPrey=state.prey?.find(p=>p.kind==='hedgehog'&&curled(p,state.turn)&&distance(a,p)===1);
    if(a.kind==='badger'&&curledPrey&&!stunned(a,state.turn)&&(a.fearUntil??0)<=state.turn)return {...plan,to:null,path:[],meals:[],unrollId:curledPrey.id};
    return a.kind==='hedgehog'&&!stunned(a,state.turn)&&!curled(a,state.turn)&&state.turn>=(a.curlReadyTurn??0)&&threat?{...plan,to:null,path:[],meals:[],curl:true}:plan;
  });
}
/** Immutable per-state reach index for gameplay and bounded route search. No persistent cache. */
function grabPlanner(state:GameState):(origin:Point)=>Point[]{
  if((!isRaccoon(state)&&state.species!=='bear')||state.climbed||state.status!=='playing')return ()=>[];
  const level=levelOf(state),blocked=new Set([...state.snakes,...state.competitors??[]].map(key));
  const prey=new Map((state.prey??[]).map(a=>[key(a),a])),food=new Set([...state.food,...state.beetles].map(key));
  const clear=(p:Point)=>{const a=prey.get(key(p));return passable(level,p)&&!blocked.has(key(p))&&!(a&&(a.climbed||captureProtected(a,state.turn)));};
  return origin=>{
    const proxy={...state,mouse:origin};let visible:Set<string>|undefined;
    const reach=state.species==='bear'?[-1,0,1].flatMap(dx=>[-1,0,1].filter(dy=>dx||dy).map(dy=>({x:origin.x+dx,y:origin.y+dy}))):neighbors(origin);
    return reach.filter(p=>{
      if(!clear(p)||p.x!==origin.x&&p.y!==origin.y&&(!clear({x:p.x,y:origin.y})||!clear({x:origin.x,y:p.y})))return false;
      if(food.has(key(p)))return true;
      const a=prey.get(key(p));return !!a&&!a.climbed&&(state.species!=='bear'||replay.historicalApex||bearGrabbable(a.kind))&&visibleAnimal(proxy,a,visible??=visibleTiles(proxy));
    });
  };
}
const grabTargets=(state:GameState):Point[]=>grabPlanner(state)(state.mouse);
function movePrey(state: GameState, plans: PreyPlan[]): void {
  // Snake strikes resolve before their unsuspecting prey moves; commitments never retarget.
  for(const plan of plans.filter(p=>p.kind==='snake')){
    const snake=state.prey?.find(p=>p.id===plan.id);if(!snake||(snake.stunUntil??0)>=state.turn)continue;
    if(plan.to&&!same(plan.to,state.mouse)&&![...state.snakes,...state.competitors??[]].some(p=>same(p,plan.to!))){
      const victim=state.prey?.find(p=>p.id===plan.ambush?.victimId&&p.kind==='mouse'&&same(p,plan.to!));
      if(victim)queuePreyReturn(state,victim.id);
      if(!state.prey?.some(p=>p.id!==snake.id&&same(p,plan.to!))){faceMovement(snake,snake,plan.to);snake.x=plan.to.x;snake.y=plan.to.y;}
    }
    finishAmbush(state,snake,plan.ambush);
  }
  const animals = [...state.beetles, ...(state.prey ?? [])];
  for (const plan of plans) {
    if(plan.kind==='snake')continue;
    const affected=state.prey?.find(p=>p.id===plan.id)??state.beetles.find(p=>p.id===plan.id);
    if(affected&&((affected.stunUntil??0)>=state.turn||curled(affected,state.turn-1)))continue;
    const prey = animals.find(p => p.id === plan.id);
    // Do not retarget mid-turn. A stopped leader also blocks its followers' committed steps.
    let moves = false;
    if (prey) for (const to of plan.path ?? (plan.to ? [plan.to] : [])) {
      if (same(to,state.mouse) || [...state.snakes,...state.competitors??[]].some(predator=>same(predator,to)) || animals.some(other=>other.id!==plan.id && same(other,to))) break;
      faceMovement(prey,prey,to); prey.x=to.x; prey.y=to.y; moves=true;
    }
    const owl=state.prey?.find(p=>p.id===plan.id&&p.kind==='owl');
    if(owl&&plan.falconWatch!==undefined){if(plan.falconWatch)owl.falconWatch={...plan.falconWatch};else delete owl.falconWatch;}
    const rabbit=state.prey?.find(p=>p.id===plan.id&&p.kind==='rabbit');
    if(rabbit)rabbit.boundRest=!!plan.boundRest;
    const deer=state.prey?.find(p=>p.id===plan.id&&p.kind==='deer');if(deer)deer.vaultRest=plan.vaultRest??0;
    const squirrel = state.prey?.find(p=>p.id===plan.id && p.kind==='squirrel');
    if (squirrel && plan.climbed !== undefined) squirrel.climbed=plan.climbed;
    const mouse = state.prey?.find(p => p.id === plan.id && p.kind === 'mouse');
    if (mouse) {
      mouse.roamTarget = plan.roamTarget ? { ...plan.roamTarget } : null;
      if (moves) mouse.roamRecent = [...(mouse.roamRecent ?? []), { ...plan.from }].slice(-12);
    }
  }
}
const canPounce = (state: GameState): boolean => isSnake(state) && state.status === 'playing' && (state.stillTurns ?? 0) >= 2;
/** A charged pounce must land on current food/prey, never an empty or merely predicted position. */
function pouncePath(state: GameState, dx: number, dy: number): Point[] | null {
  if (!canPounce(state) || !Number.isInteger(dx) || !Number.isInteger(dy)) return null;
  const cardinal = (Math.abs(dx) === 2 && dy === 0) || (Math.abs(dy) === 2 && dx === 0);
  const diagonal = Math.abs(dx) === 1 && Math.abs(dy) === 1;
  if (!cardinal && !diagonal) return null;
  const start = state.mouse, level = levelOf(state);
  const end = { x: start.x + dx, y: start.y + dy };
  if (![...state.food, ...(state.prey ?? [])].some(food => same(food, end))) return null;
  const path = cardinal ? [{ x: start.x + dx / 2, y: start.y + dy / 2 }, end] : [end];
  if (path.some(p=>state.competitors?.some(a=>same(a,p))) || !path.every(p => passable(level, p)) || path.slice(0, -1).some(p => tileAt(level, p) === 'exit')) return null;
  if (diagonal && (!passable(level, { x: end.x, y: start.y }) || !passable(level, { x: start.x, y: end.y }))) return null;
  return path;
}
function pounceTargets(state: GameState): Point[] {
  return [[0, -2], [2, 0], [0, 2], [-2, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]
    .flatMap(([dx, dy]) => { const path = pouncePath(state, dx, dy); return path ? [path.at(-1)!] : []; });
}
function swoopPath(state: GameState, dx: number, dy: number): Point[] | null {
  if (!isOwl(state) || state.status !== 'playing' || !Number.isInteger(dx) || !Number.isInteger(dy)
    || !((Math.abs(dx)===2&&dy===0)||(Math.abs(dy)===2&&dx===0))) return null;
  const target={x:state.mouse.x+dx,y:state.mouse.y+dy};
  const prey=state.prey?.find(p=>same(p,target));
  if (!prey || !visibleAnimal(state,prey) || preySeesPlayer(state,prey)) return null;
  const path=[{x:state.mouse.x+dx/2,y:state.mouse.y+dy/2},target];
  return path.every(p=>owlPassable(levelOf(state),p)&&!state.competitors?.some(a=>same(a,p))) ? path : null;
}
/** Rabbit runs through both cells; no jumping over trees/rocks or intermediate exits. */
function boundPath(state:GameState,dx:number,dy:number):Point[]|null {
  if(!isRabbit(state)||state.status!=='playing'||state.boundRest||!Number.isInteger(dx)||!Number.isInteger(dy)
    || !((Math.abs(dx)===2&&dy===0)||(Math.abs(dy)===2&&dx===0)))return null;
  const path=[{x:state.mouse.x+dx/2,y:state.mouse.y+dy/2},{x:state.mouse.x+dx,y:state.mouse.y+dy}];
  const level=levelOf(state);
  return path.every(p=>passable(level,p)&&tileAt(level,p)!=='tree'&&!state.competitors?.some(a=>same(a,p)))&&tileAt(level,path[0])!=='exit'?path:null;
}
/** Deer skips one interior rock; only the landing is occupied or collected. */
function vaultPath(state:GameState,dx:number,dy:number):Point[]|null{
  if(!isDeer(state)||state.status!=='playing'||state.vaultRest!==0||!Number.isInteger(dx)||!Number.isInteger(dy)||!((Math.abs(dx)===2&&dy===0)||(Math.abs(dy)===2&&dx===0)))return null;
  const level=levelOf(state),over={x:state.mouse.x+dx/2,y:state.mouse.y+dy/2},to={x:state.mouse.x+dx,y:state.mouse.y+dy};
  if(!interiorRock(level,over)||!passable(level,to)||[...state.snakes,...state.beetles,...state.prey??[],...state.competitors??[]].some(p=>same(p,over)||same(p,to)))return null;
  return [to];
}
const vaultTargets=(state:GameState):Point[]=>[[0,-2],[2,0],[0,2],[-2,0]].flatMap(([dx,dy])=>vaultPath(state,dx,dy)??[]);
const boundTargets = (state:GameState):Point[] => [[0,-2],[2,0],[0,2],[-2,0]].flatMap(([dx,dy])=>{const p=boundPath(state,dx,dy);return p?[p[1]]:[];});
const strikePath = (state: GameState, dx: number, dy: number): Point[] | null => isOwl(state) ? swoopPath(state,dx,dy) : pouncePath(state,dx,dy);
const strikeTargets = (state: GameState): Point[] => isOwl(state)
  ? [[0,-2],[2,0],[0,2],[-2,0]].flatMap(([dx,dy])=>{const path=swoopPath(state,dx,dy);return path?[path.at(-1)!]:[];})
  : pounceTargets(state);
const playerPassable = (state: GameState, p: Point): boolean => !state.climbed && !curled(state,state.turn)
  && !state.prey?.some(a=>same(a,p)&&captureProtected(a,state.turn))
  && !state.snakes.some(a=>same(a,p)&&stunned(a,state.turn)) && !state.competitors?.some(a=>same(a,p))
  && (isOwl(state) ? owlPassable(levelOf(state),p) || tileAt(levelOf(state),p)==='exit' : passable(levelOf(state),p)||isBobcat(state)&&interiorRock(levelOf(state),p))
  && !((isFox(state)||isBobcat(state)||hungrySpecies(state.species)) && state.prey?.some(prey=>prey.climbed&&same(prey,p)));
function collect(state: GameState,at:Point=state.mouse,adjacentGrab=false): boolean {
  if (state.climbed) return false;
  const before = state.levelScore, beforeTally={...state.tally}, level=levelOf(state);
  for (const food of state.food.filter(f => same(f, at))) {
    state.tally[food.kind] = (state.tally[food.kind] ?? 0) + 1; state.levelScore += foodPoints(food.kind,level);
    state.message = food.kind==='earthworm'||food.kind==='caterpillar'||food.kind==='twigs'?'Gathered '+food.kind+'. +'+foodPoints(food.kind,level):food.kind==='shoots'||food.kind==='clover'||food.kind==='dandelion'||food.kind==='leaves' ? 'Fresh '+food.kind+' for the little ones. +'+foodPoints(food.kind,level) : food.kind === 'acorn' ? 'An acorn for the little ones. +10' : food.kind === 'mushroom' ? 'A mushroom for dinner. +20' : food.kind === 'berry' ? 'A berry for the little ones. +10' : food.kind === 'egg' ? 'An egg for the little ones. +10' : 'Seeds in your satchel. +5';
  }
  state.food = state.food.filter(f => !same(f, at));
  const beetle = state.beetles.find(b => same(b, at));
  if (beetle) { state.tally.beetle++; state.levelScore += VALUES.beetle; state.message = 'Caught a beetle! A proper dinner. +25'; }
  state.beetles = state.beetles.filter(b => !same(b, at));
  const caught=(state.prey??[]).filter(p=>same(p,at)&&(!p.climbed||isOwl(state))&&(!adjacentGrab||state.species!=='bear'||replay.historicalApex||bearGrabbable(p.kind)));
  for (const prey of caught) {
    state.tally[prey.kind] = (state.tally[prey.kind] ?? 0) + 1; state.levelScore += foodPoints(prey.kind,level);
    state.message = 'Caught a ' + prey.kind + '! Dinner for the little ones. +' + foodPoints(prey.kind,level);
  }
  if (state.prey) state.prey = state.prey.filter(p => !caught.includes(p));
  refill(state,FOOD_KINDS.reduce((sum,kind)=>sum+((state.tally[kind]??0)-(beforeTally[kind]??0))*nutrition(state,kind,foodPoints(kind,level)),0));
  return before !== state.levelScore;
}
function act(original: GameState, action: Action): Transition {
  if (action.type === 'retry') {
    if (original.status !== 'caught') return { state: original, accepted: false };
    return { state: beginLevel(original.levelIndex, original.completed, original.retries + 1, original.species, original.trip, original.hunger?.entry), accepted: true };
  }
  if (action.type === 'continue') {
    if (original.status !== 'between') return { state: original, accepted: false };
    return { state: beginLevel(original.levelIndex + 1, original.completed, original.retries, original.species, original.trip, original.hunger?.reserve), accepted: true };
  }
  if (original.status !== 'playing') return { state: original, accepted: false };
  if(action.type==='distract'){
    if(!canDistract(original)||!distractTargets(original).some(p=>p.id===action.id&&p.actor===action.actor))return {state:original,accepted:false};
    const state=structuredClone(original);state.distracted={id:action.id,actor:action.actor};state.distractReadyTurn=state.turn+2;
    delete state.heard;state.message='A distraction. Watch the new intention, then make your move.';
    return {state,accepted:true};
  }
  if(action.type==='daze'){
    if(!dazeTargets(original).some(p=>p.id===action.id&&p.actor===action.actor))return {state:original,accepted:false};
    const state=structuredClone(original),target=actor(state,action.id,action.actor)!;
    state.dazed={id:action.id,actor:action.actor,before:Object.fromEntries(EFFECT_KEYS.filter(k=>target[k]!==undefined).map(k=>[k,target[k]]))};
    stun(target,state.turn,true);state.dazeReadyTurn=state.turn+2;
    state.message='Dazed. Make your move.';return {state,accepted:true};
  }
  if(action.type==='curl'&&!canCurl(original)||action.type==='unroll'&&!playerCurled(original))return {state:original,accepted:false};
  const charge=action.type==='charge'?chargeTargets(original).find(p=>p.id===action.id&&p.actor===action.actor):undefined;
  if(action.type==='charge'&&!charge)return {state:original,accepted:false};
  const level = levelOf(original);
  if(usesFalconEnergy(original)&&falconEnergyRemaining(original,level)<=0)return {state:original,accepted:false};
  const flight=action.type==='fly'?flightChoices(original).find(p=>p.dx===action.dx&&p.dy===action.dy):undefined;
  if(action.type==='fly'&&!flight||action.type==='stop'&&!canStop(original))return {state:original,accepted:false};
  if(isFalcon(original)&&action.type==='wait'&&original.flight!.steps>0&&flightChoices(original).length)return {state:original,accepted:false};
  if (original.climbed && (action.type === 'move' || action.type === 'pounce' || action.type === 'swoop')) return { state:original, accepted:false };
  if (action.type === 'climb' && !canClimb(original)) return { state:original, accepted:false };
  if (action.type === 'descend' && (!(isSquirrel(original)||isRaccoon(original)) || !original.climbed)) return { state:original, accepted:false };
  if (action.type === 'listen') return {state:original,accepted:false};
  let path: Point[] = flight?.path??[];
  if (action.type === 'move') {
    if (!canMove(original,action.dx,action.dy)) return { state: original, accepted: false };
    path = original.species==='wolf'?wolfPath(original,action.dx,action.dy)!:[{ x: original.mouse.x + action.dx, y: original.mouse.y + action.dy }];
    if (!playerPassable(original,path[0])) return { state: original, accepted: false };
  }
  if (action.type === 'pounce' || action.type === 'swoop' || action.type === 'bound' || action.type === 'vault') {
    const valid = action.type === 'vault' ? vaultPath(original,action.dx,action.dy) : action.type === 'bound' ? boundPath(original,action.dx,action.dy) : action.type === 'swoop' ? swoopPath(original,action.dx,action.dy) : pouncePath(original, action.dx, action.dy);
    if (!valid) return { state: original, accepted: false };
    path = valid;
  }
  if (action.type === 'hide' && !canHide(original)) return { state: original, accepted: false };
  // Capture permission is fixed before this action: remembered terrain and mid-move reveals do not count.
  const visible = visibleTiles(original);
  const seenPredators = new Set(original.snakes.filter(s=>visibleAnimal(original,s,visible)).map(s=>s.id));
  const plans = planSnakes(original), preyPlans = planPrey(original, plans), competitors=planCompetitors(original,plans), noises: Point[] = [];
  const state = structuredClone(original);
  state.turn++;
  const npcOpportunity=!npcPaused(original);
  if(state.species==='wolf'&&!legacyWolf)state.npcTurn=npcTurn(original)+Number(npcOpportunity);
  if(action.type==='curl')startCurl(state,original.turn);
  if(action.type==='unroll')delete state.curlUntil;
  if(state.species==='hedgehog'){
    state.curlCharge=action.type==='curl'||action.type==='unroll'||playerCurled(original)?0:Math.min(3,curlCharge(original)+1);
    delete state.curlReadyTurn;
  }
  if(charge){
    const target=actor(state,charge.id,charge.actor)!,dx=Math.sign(charge.x-state.mouse.x),dy=Math.sign(charge.y-state.mouse.y);
    const behind={x:target.x+dx,y:target.y+dy};
    const free=passable(level,behind)&&tileAt(level,behind)!=='exit'&&![state.mouse,...state.snakes,...state.prey??[],...state.beetles,...state.competitors??[]].some(a=>same(a,behind));
    const landing=free?{x:target.x,y:target.y}:{x:target.x-dx,y:target.y-dy};
    if(free){faceMovement(target,target,behind);Object.assign(target,behind);}
    path=[];for(let n=1;n<=distance(state.mouse,landing);n++)path.push({x:state.mouse.x+dx*n,y:state.mouse.y+dy*n});
    stun(target,state.turn);
    for(const plan of [...plans,...preyPlans,...competitors])if(plan.id===charge.id){plan.to=null;plan.path=[];if('danger'in plan){plan.danger=[];plan.arc=[];}if('ambush'in plan)delete plan.ambush;if('meals'in plan)plan.meals=[];}
    // The struck animal is never collected. Ordinary forage along the clear approach still is.
  }
  for(const plan of [...preyPlans,...competitors])if('curl'in plan&&plan.curl){const a=state.prey?.find(p=>p.id===plan.id)??state.competitors?.find(p=>p.id===plan.id);if(a&&!stunned(a,original.turn))startCurl(a,original.turn);}
  delete state.distracted;delete state.dazed;
  if(state.distractReadyTurn!==undefined&&state.distractReadyTurn<=state.turn)delete state.distractReadyTurn;
  if(isRabbit(state))state.boundRest=action.type==='bound';
  if(isDeer(state))state.vaultRest=action.type==='vault'?3:Math.max(0,(state.vaultRest??0)-1);
  if (state.heard) delete state.heard;
  if (isSnake(state)) state.stillTurns = path.length ? 0 : Math.min(2, (state.stillTurns ?? 0) + 1);
  if(action.type==='stop'){state.flight={heading:null,steps:0};state.message='Stopped. Choose a new direction.';}
  if(flight){
    const before=state.levelScore;path=resolvePlayerFlight(state,level,flight,visible,seenPredators);
    if(state.levelScore>before)noises.push({...state.mouse});
  }else if (path.length) {
    state.hidden = false;
    state.message = action.type === 'vault' ? 'Over the rock, toward home.' : action.type === 'bound' ? 'A quick bound across the meadow.' : action.type === 'swoop' ? 'A silent swoop through the woodland.' : action.type === 'pounce' ? 'A quick pounce through the woodland.' : 'A small step closer to home.';
    for (const p of path) {
      const predator = state.snakes.find(s=>same(s,p));
      if (predator && !seenPredators.has(predator.id)) {
        state.message = 'A ' + predatorName(state,predator) + ' blocks your way.'; break;
      }
      faceMovement(state, state.mouse, p);
      state.mouse = { ...p };
      discoverSnakes(state);
      if (predator) { catchMouse(state); break; }
      const beforePickup=state.levelScore;
      if (collect(state)) noises.push({ ...state.mouse });
      if(isRaccoon(state)||state.species==='bear'){
        for(const target of grabTargets(state))if(collect(state,target,true))noises.push({...target});
        if(state.levelScore>beforePickup)state.message='Gathered dinner within reach. +'+(state.levelScore-beforePickup);
      }
      if (tileAt(level, state.mouse) === 'exit') {
        break; // Settle only after pickup and this turn's hunger drain.
      }
    }
  } else if(action.type==='stop'){ /* Heading reset above; stopping still advances NPCs. */ }
  else if(action.type==='curl')state.message='Curled safely. Wait or unroll.';
  else if(action.type==='unroll')state.message='Unrolled. Ready to move.';
  else if(action.type==='charge')state.message='A charge. The animal skips its next turn.';
  else if (action.type === 'climb') {
    state.climbed = true; state.hidden = false; state.message = isRaccoon(state) ? 'Above the wolves. A view over the rocks.' : 'Above the foxes. Watch for owls.';
  } else if (action.type === 'descend') {
    state.climbed = false; state.message = 'Back on the ground.';
  } else if (action.type === 'hide') {
    state.hidden = true;
    state.message = 'Still as a leaf. Moving will reveal you; waiting keeps you hidden.';
  } else state.message = state.hidden ? 'You stay hidden while the woodland moves.' : 'You wait. The woodland takes a turn.';
  if(state.status==='playing')metabolize(state);
  if(state.status==='playing'&&path.length&&tileAt(level,state.mouse)==='exit'){
    state.completed.push({levelId:level.id,score:state.levelScore,food:{...state.tally},turns:state.turn,...(state.hunger?{hunger:{...state.hunger}}:{})});
    state.status=state.levelIndex===levelsFor(state.species,state.trip).length-1?(state.species==='bear'&&hungerLabel(state)==='Hungry'?'home-hungry':'won'):'between';
    if(state.status==='won'&&state.species==='wolf'&&!replay.historicalApex&&!replay.historicalPlaytest&&!completionStar(state,levelsFor(state.species,state.trip)))state.status='home-hungry';
    state.message=state.status==='home-hungry'?'Home, but still hungry. No victory this time.':state.status==='won'?'Home. They heard you coming.':'One trail behind you. A little closer to home.';
  }
  // A final-unit exit has already settled; otherwise exhaustion precedes NPC resolution.
  exhaustFalcon(state,level);
  if (state.status === 'playing') {
    if(npcOpportunity)moveSnakes(state, plans, seenPredators);
    if (state.status === 'playing') {
      if(npcOpportunity){moveCompetitors(state,level,competitors,replay.historicalApex);movePrey(state, preyPlans);}
      returnFood(state,level,visibleTiles(state));
      if (isOwl(state)||isFox(state)||isRaccoon(state)||isBobcat(state)) returnPrey(state, level, visibleTiles(state));
      for (const predator of state.snakes.filter(p=>npcOpportunity&&npcKind(state,level,p.id)==='raccoon')) {
        const heard = noises.find(p => squareDistance(p, predator) <= 3);
        if (heard && !snakeSeesMouse(state, predator)) { predator.lastHeard = { ...heard }; predator.searchTurns = 2; }
      }
    }
  }
  expireEffects(state);
  discoverSnakes(state);
  reveal(state);
  return { state, accepted: true };
}

/** Direction to the closest reachable exit, without revealing the map. */
function exitHint(state: GameState): string {
  const exits = levelOf(state).exits;
  const closest = [...exits].sort((a, b) => distance(a, state.mouse) - distance(b, state.mouse))[0];
  const dx = closest.x - state.mouse.x, dy = closest.y - state.mouse.y;
  return (dy < 0 ? 'N' : dy > 0 ? 'S' : '') + (dx < 0 ? 'W' : dx > 0 ? 'E' : '') || 'Here';
}
function nearbyThreat(state: GameState): boolean {
  return state.snakes.some(s => (!s.ambush || playerDetects(state,s) || state.turn===s.ambush.start)
    && (isOwl(state) ? squareDistance(s,state.mouse)<=7 : (isSnake(state) ? squareDistance(s, state.mouse) : distance(s, state.mouse)) <= 5));
}
function tallyScore(tally: Tally, level?: Level): number {
  return FOOD_KINDS.reduce((sum, kind) => sum + (tally[kind] ?? 0) * foodPoints(kind,level), 0);
}

return { flightChoices, grabPlanner, wolfPath, canDaze,dazeTargets,chargeTargets, planCompetitors, vaultPath,vaultTargets, canDistract, distractTargets, grabTargets, boundPath, boundTargets, canMove, squeezePeek, visibleAnimal, rustles, levelsFor, levelOf, lineOfSight, visibleTiles, newGame, totalScore, canHide, canClimb, playerPassable, strikePath, strikeTargets, swoopPath, pathStep, snakeSeesMouse, planSnakes, preySeesPlayer, planPrey, canPounce, pouncePath, pounceTargets, act, exitHint, nearbyThreat, tallyScore };
}

export type GameEngine = ReturnType<typeof createEngine>;
export const { flightChoices, wolfPath, canDaze,dazeTargets,chargeTargets, planCompetitors, vaultPath,vaultTargets, canDistract, distractTargets, grabTargets, boundPath, boundTargets, canMove, squeezePeek, visibleAnimal, rustles, levelsFor, levelOf, lineOfSight, visibleTiles, newGame, totalScore, canHide, canClimb, playerPassable, strikePath, strikeTargets, swoopPath, pathStep, snakeSeesMouse, planSnakes, preySeesPlayer, planPrey, canPounce, pouncePath, pounceTargets, act, exitHint, nearbyThreat, tallyScore } = createEngine();
