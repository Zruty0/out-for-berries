import { tileAt } from './geometry';
import type { GameState, Level, Point } from './types';

export const interiorRock=(level:Level,p:Point):boolean=>p.x>0&&p.y>0&&p.x<level.width-1&&p.y<level.height-1&&tileAt(level,p)==='rock';
export const onRock=(state:GameState,level:Level):boolean=>state.species==='bobcat'&&interiorRock(level,state.mouse);
export const raccoonPerched=(state:GameState,level:Level):boolean=>state.species==='raccoon'&&!!state.climbed&&tileAt(level,state.mouse)==='tree';
export const wolfRefuge=(state:GameState,level:Level):boolean=>onRock(state,level)||raccoonPerched(state,level);
export const tall=(state:GameState,level:Level):boolean=>state.species==='bear'||state.species==='deer'||state.species==='moose'||onRock(state,level)||raccoonPerched(state,level);
