import { npcTurn } from './npc-cadence';
import { distance, key, neighbors, passable, same, squareDistance, tileAt } from './geometry';
import type { GameState, Level, Point, Snake } from './types';
import type { SnakePlan } from './engine';

type Sight = (level: Level, from: Point, to: Point) => boolean;
export const predatorKind = (level: Level, id: string): 'fox' | 'owl' => level.snakes.find(s => s.id === id)?.kind === 'owl' ? 'owl' : 'fox';
export function squirrelSees(state: GameState, snake: Snake, level: Level, sight: Sight): boolean {
  if(state.hidden&&(state.species==='snake'&&squareDistance(snake,state.mouse)>=3||!snake.lastSeen||!same(snake.lastSeen,state.mouse)))return false;
  if (predatorKind(level,snake.id) === 'owl') return squareDistance(snake,state.mouse) <= 4;
  if (state.climbed) return false;
  // A close pursuit does not expire behind a corner; trees explicitly break it.
  return snake.lastSeen !== null && distance(snake,state.mouse) <= 2
    || distance(snake,state.mouse) <= 4 && sight(level,snake,state.mouse);
}
export function owlPassable(level: Level, p: Point): boolean {
  return p.x > 0 && p.y > 0 && p.x < level.width-1 && p.y < level.height-1 && tileAt(level,p) !== 'exit';
}
export function woodlandStep(level: Level, start: Point, target: Point, blocked: Set<string>, flying: boolean): Point | null {
  if (same(start,target)) return null;
  const queue = [{ p: start, first: null as Point | null }], seen = new Set([key(start)]);
  for (let i=0;i<queue.length;i++) for (const p of neighbors(queue[i].p)) {
    if (!(flying ? owlPassable(level,p) : passable(level,p)) || blocked.has(key(p)) || seen.has(key(p))) continue;
    const first = queue[i].first ?? p;
    if (same(p,target)) return first;
    seen.add(key(p)); queue.push({ p, first });
  }
  return null;
}
export function planSquirrelPredators(state: GameState, level: Level, sight: Sight, onlyId?:string,ignorePlayerId?:string): SnakePlan[] {
  const animals = structuredClone(state.snakes), plans: SnakePlan[] = [];
  for (const animal of animals.filter(p=>!onlyId||p.id===onlyId)) {
    const kind = predatorKind(level,animal.id), seesMouse = animal.id!==ignorePlayerId&&squirrelSees(state,animal,level,sight);
    const definition = level.snakes.find(s => s.id === animal.id)!;
    let patrol = definition.patrol[animal.patrolIndex];
    if (kind === 'fox' && state.climbed && same(patrol,state.mouse))
      patrol = definition.patrol[(animal.patrolIndex+1)%definition.patrol.length];
    const target = animal.id===ignorePlayerId ? patrol : seesMouse ? state.mouse : kind === 'fox' && state.climbed ? patrol : animal.lastSeen ?? patrol;
    const resting = kind === 'owl' && (npcTurn(state)+1)%4 === 0;
    const blocked = new Set([...animals.filter(s => s.id!==animal.id), ...level.exits,...state.competitors??[],...state.beetles,...(state.prey??[]),
      ...(kind === 'fox' && state.climbed ? [state.mouse] : [])].map(key));
    const to = resting ? null : woodlandStep(level,animal,target,blocked,kind === 'owl');
    plans.push({ id: animal.id, kind, from: { x:animal.x,y:animal.y }, to, target:{...target}, seesMouse, resting, spotting:false });
    if (to) { animal.x=to.x; animal.y=to.y; }
  }
  return plans;
}
/** Committed arrows never retarget. Climbing or an unobserved player encounter may cancel a step.
 * Player capture is fail-closed without the engine's pre-action visibility snapshot. */
export function moveSquirrelPredators(state: GameState, plans: SnakePlan[], level: Level, sight: Sight, seenPredators: ReadonlySet<string> = new Set()): void {
  for (const animal of state.snakes) {
    const plan=plans.find(p=>p.id===animal.id);if(!plan)continue;
    const fox=plan.kind==='fox';
    if (fox && !plan.quarry && state.climbed && (plan.seesMouse || animal.lastSeen)) {
      animal.lastSeen=null; animal.lastHeard=null; animal.searchTurns=0; animal.alert=false;
      continue; // One confused turn, then return to the long patrol. No camping.
    }
    if (plan.seesMouse) { animal.lastSeen={...plan.target}; animal.searchTurns=4; }
    const surprise = !!plan.to && same(plan.to,state.mouse) && !seenPredators.has(animal.id);
    if (surprise) state.message='An unseen '+plan.kind+' stops short.';
    if (plan.to && !surprise && !(fox && state.climbed && same(plan.to,state.mouse))
      && !state.snakes.some(other=>other.id!==animal.id && same(other,plan.to!))) {
      if (plan.to.x!==animal.x) animal.facing=plan.to.x<animal.x?'left':'right';
      animal.x=plan.to.x; animal.y=plan.to.y;
    }
    if (same(animal,state.mouse) && seenPredators.has(animal.id)) {
      state.status='caught'; state.hidden=false; if(state.species==='squirrel')state.climbed=false;
      state.message='Caught by '+(fox?'a fox':'an owl')+'. Your earlier trails are safe.'; return;
    }
    animal.alert=squirrelSees(state,animal,level,sight);
    if (animal.alert) { animal.lastSeen={...state.mouse}; animal.searchTurns=4; }
    else if (animal.lastSeen) {
      if (!plan.resting) animal.searchTurns--;
      if (same(animal,animal.lastSeen) || animal.searchTurns<=0) { animal.lastSeen=null; animal.searchTurns=0; }
    } else if (same(animal,plan.target)) {
      const definition=level.snakes.find(s=>s.id===animal.id)!;
      const reached=definition.patrol.findIndex(p=>same(p,plan.target));
      animal.patrolIndex=((reached<0?animal.patrolIndex:reached)+1)%definition.patrol.length;
    }
  }
}
