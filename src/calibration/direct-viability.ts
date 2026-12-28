import { createEngine } from '../game/engine';
import type { Action, GeneratedTrip } from '../game/types';
import type { DirectMap } from './direct-generator';

/** One bounded replay of the constructed escape path; no difficulty measurement or map selection. */
export function certifyTrip(maps: readonly DirectMap[], trip?: GeneratedTrip) {
  if (!maps.length || maps.some(m => m.species !== maps[0].species)) throw Error('Invalid trip catalog');
  const engine = createEngine({ mouse: maps.map(m => m.level), snake: maps.map(m => m.level), squirrel: maps.map(m => m.level), fox: maps.map(m => m.level), owl: maps.map(m => m.level) });
  let state = engine.newGame(maps[0].species, trip);
  const actions: Action[] = [];
  for (const [i, map] of maps.entries()) {
    if (map.escapeRoute.length < 2) return { status: 'uncertified', turns: actions.length, actions };
    for (const destination of map.escapeRoute.slice(1)) {
      const action: Action = { type: 'move', dx: destination.x - state.mouse.x, dy: destination.y - state.mouse.y };
      const result = engine.act(state, action); actions.push(action); state = result.state;
      if (!result.accepted || state.status === 'caught') return { status: 'uncertified', turns: actions.length, actions };
    }
    if (i < maps.length - 1) {
      const action: Action = { type: 'continue' }, next = engine.act(state, action);
      if (!next.accepted) return { status: 'uncertified', turns: actions.length, actions };
      state = next.state; actions.push(action);
    }
  }
  return { status: state.status === 'won' ? 'survived' : 'uncertified', turns: actions.filter(a => a.type === 'move').length, actions };
}
