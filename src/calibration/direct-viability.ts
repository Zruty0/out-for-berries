import { createEngine } from '../game/engine';
import { key, neighbors, same, tileAt } from '../game/geometry';
import { owlPassable } from '../game/squirrel-predators';
import type { GameState, Level, Point, Action, GeneratedTrip } from '../game/types';
import type { DirectMap } from './direct-generator';

/** Find one flight step through the committed danger map; no foraging or difficulty policy. */
function flightStep(state:GameState,level:Level,danger:Set<string>,allowed=(p:Point)=>owlPassable(level,p)||tileAt(level,p)==='exit'):Point|null{
  const queue=[{point:state.mouse,first:null as Point|null}],seen=new Set([key(state.mouse)]);
  for(let i=0;i<queue.length;i++)for(const p of neighbors(queue[i].point)){
    if(!allowed(p)||danger.has(key(p))||seen.has(key(p)))continue;
    const first=queue[i].first??p;if(level.exits.some(e=>same(e,p)))return first;
    seen.add(key(p));queue.push({point:p,first});
  }
  // Wait for a sweeping pass to clear; if already threatened, move to any safe neighbor.
  return danger.has(key(state.mouse))?neighbors(state.mouse).find(p=>allowed(p)&&!danger.has(key(p)))??null:null;
}
/** Legacy route replay; v4 Owl uses bounded flight escape through committed danger. No difficulty measurement. */
export function certifyTrip(maps: readonly DirectMap[], trip?: GeneratedTrip) {
  if (!maps.length || maps.some(m => m.species !== maps[0].species)) throw Error('Invalid trip catalog');
  const engine = createEngine({ mouse: maps.map(m => m.level), snake: maps.map(m => m.level), squirrel: maps.map(m => m.level), fox: maps.map(m => m.level), owl: maps.map(m => m.level), rabbit: maps.map(m => m.level), raccoon: maps.map(m => m.level), deer: maps.map(m=>m.level), bobcat: maps.map(m=>m.level), hedgehog: maps.map(m=>m.level), badger: maps.map(m=>m.level), moose: maps.map(m=>m.level) });
  let state = engine.newGame(maps[0].species, trip);
  const actions: Action[] = [];
  for (const [i, map] of maps.entries()) {
    if (trip && (trip.version >= 11 || trip.version >= 4 && map.species === 'owl')) {
      const level=map.level,limit=4*(level.width+level.height);
      for(let step=0;step<limit&&state.status==='playing';step++){
        const plans=engine.planSnakes(state),danger=new Set([...state.snakes,...state.competitors??[],...plans.flatMap(p=>[...(p.danger??(trip.version>=11&&p.to?[p.to]:[])),...(p.arc??[])])].map(key));
        const to=flightStep(state,level,danger,trip.version>=11?p=>engine.playerPassable(state,p):undefined);
        if(!to&&danger.has(key(state.mouse)))return {status:'uncertified',turns:actions.length,actions};
        const second=to&&map.species==='rabbit'?flightStep({...state,mouse:to},level,danger,p=>engine.playerPassable(state,p)):null;
        const bound=second&&engine.boundPath(state,second.x-state.mouse.x,second.y-state.mouse.y);
        const action:Action=bound&&same(bound[0],to!)?{type:'bound',dx:second!.x-state.mouse.x,dy:second!.y-state.mouse.y}:to?{type:'move',dx:to.x-state.mouse.x,dy:to.y-state.mouse.y}:{type:'wait'};
        const next=engine.act(state,action);actions.push(action);state=next.state;
        if(!next.accepted||state.status==='caught')return {status:'uncertified',turns:actions.length,actions};
      }
      if(state.status==='playing')return {status:'uncertified',turns:actions.length,actions};
    } else {
    if (map.escapeRoute.length < 2) return { status: 'uncertified', turns: actions.length, actions };
    for (let j=1;j<map.escapeRoute.length;j++) {
      const destination=map.escapeRoute[j],next=map.escapeRoute[j+1];
      const bound=map.species==='rabbit'&&next&&engine.boundPath(state,next.x-state.mouse.x,next.y-state.mouse.y);
      const action: Action = bound&&same(bound[0],destination) ? {type:'bound',dx:next.x-state.mouse.x,dy:next.y-state.mouse.y}
        : { type: 'move', dx: destination.x - state.mouse.x, dy: destination.y - state.mouse.y };
      if(action.type==='bound')j++;
      const result = engine.act(state, action); actions.push(action); state = result.state;
      if (!result.accepted || state.status === 'caught') return { status: 'uncertified', turns: actions.length, actions };
    }
    }
    if (i < maps.length - 1) {
      const action: Action = { type: 'continue' }, next = engine.act(state, action);
      if (!next.accepted) return { status: 'uncertified', turns: actions.length, actions };
      state = next.state; actions.push(action);
    }
  }
  return { status: state.status === 'won' ? 'survived' : 'uncertified', turns: actions.filter(a => a.type === 'move' || a.type === 'wait' || a.type === 'bound').length, actions };
}
