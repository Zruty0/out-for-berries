import type { GameState, Level, PredatorKind } from './types';
export function npcKind(state:GameState,level:Level,id:string):PredatorKind{
  return level.snakes.find(p=>p.id===id)?.kind ?? (state.species==='snake'?'raccoon':'snake');
}
