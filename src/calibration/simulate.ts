import { createEngine } from '../game/engine';
import type { Action, Species } from '../game/types';
import type { GeneratedMap } from './generator';
import { createPlayer, observe, PROFILES } from './player';
import { DEATH_SCORE } from './metrics';

export interface Trial {
  seed: number; profile: string; status: 'survived' | 'died' | 'timeout';
  raw: number | null; collected: number; turns: number; actions?: Action[];
}
export function simulate(map: GeneratedMap, seed: number, profileIndex: number, options: { oracle?: boolean; record?: boolean; maxTurns?: number; exitOnly?: boolean } = {}): Trial {
  const catalog: Record<Species, readonly typeof map.level[]> = { mouse: [map.level], snake: [map.level], squirrel: [map.level], fox: [map.level], owl: [map.level], rabbit: [map.level], raccoon: [map.level], deer: [map.level], bobcat: [map.level], hedgehog: [map.level], badger: [map.level], moose: [map.level], wolf:[map.level], bear:[map.level], falcon:[map.level] };
  const engine = createEngine(catalog), choose = createPlayer(map.species, seed, profileIndex, options.oracle, options.exitOnly);
  let state = engine.newGame(map.species);
  const maxTurns = options.maxTurns ?? map.level.width * map.level.height * (options.oracle ? 8 : 4);
  const actions: Action[] = [];
  while (state.status === 'playing' && state.turn < maxTurns) {
    const action = choose(observe(engine, state, options.oracle));
    const result = engine.act(state, action);
    if (!result.accepted) throw Error('Player issued an invalid action: ' + JSON.stringify(action));
    if (options.record) actions.push(action);
    state = result.state;
  }
  const status = state.status === 'won' ? 'survived' : state.status === 'caught' ? 'died' : 'timeout';
  return { seed, profile: options.exitOnly ? 'exit' : PROFILES[profileIndex % PROFILES.length].name, status,
    raw: status === 'died' ? DEATH_SCORE : status === 'survived' ? state.levelScore : null,
    collected: state.levelScore, turns: state.turn, ...(options.record ? { actions } : {}) };
}
