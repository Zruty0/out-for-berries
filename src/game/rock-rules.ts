import { tileAt } from './geometry';
import type { GameState, Level, Point } from './types';

export const interiorRock=(level:Level,p:Point):boolean=>p.x>0&&p.y>0&&p.x<level.width-1&&p.y<level.height-1&&tileAt(level,p)==='rock';
export const onRock=(state:GameState,level:Level):boolean=>state.species==='bobcat'&&interiorRock(level,state.mouse);
export const tall=(state:GameState,level:Level):boolean=>state.species==='deer'||onRock(state,level);
