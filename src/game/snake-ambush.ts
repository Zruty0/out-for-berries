import { distance, key, squareDistance, tileAt } from './geometry';
import type { GameState, Level, Point, Ambusher } from './types';
export interface AmbushPlan { action:'hide'|'wait'|'wake'|'strike'; duration?:number; target?:Point; victimId?:string }
export interface Victim extends Point { id:string }
/** Stable pseudo-random duration: previews and reloads never roll another timer. */
export function ambushDuration(id:string,turn:number,levelId:string):number {
  let n=turn>>>0;
  for(const c of levelId+':'+id)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;
  n^=n<<13;n^=n>>>17;n^=n<<5;
  return 3+(n>>>0)%5;
}
export function planAmbush(state:GameState,level:Level,snake:Ambusher&Point&{id:string},prey:Victim[],ordinaryStrike=false):AmbushPlan|null {
  const adjacent=prey.find(p=>distance(snake,p)===1);
  if(adjacent&&(snake.ambush||ordinaryStrike&&(state.turn+1)%2===1))return {action:'strike',target:{x:adjacent.x,y:adjacent.y},victimId:adjacent.id};
  if(snake.ambush)return {action:state.turn+1>=snake.ambush.end?'wake':'wait'};
  if(tileAt(level,snake)==='grass'&&state.turn+1>=(snake.ambushReadyTurn??0)&&prey.some(p=>squareDistance(snake,p)>1))
    return {action:'hide',duration:ambushDuration(snake.id,state.turn,level.id)};
  return null;
}
export function finishAmbush(state:GameState,snake:Ambusher&Point,plan?:AmbushPlan):void {
  if(plan?.action==='hide'){
    snake.ambush={start:state.turn,end:state.turn+plan.duration!,discovered:squareDistance(snake,state.mouse)<=1};
    delete snake.ambushReadyTurn;
  }else if(plan?.action==='wake'||plan?.action==='strike'){
    delete snake.ambush;snake.ambushReadyTurn=state.turn+2;
  }
}
export function discoverSnakes(state:GameState):void {
  for(const snake of [...state.snakes,...(state.prey??[]),...state.competitors??[]])if(snake.ambush&&squareDistance(snake,state.mouse)<=1)snake.ambush.discovered=true;
}
export function playerDetects(state:GameState,animal:Ambusher&Point):boolean {
  return !animal.ambush||animal.ambush.discovered||squareDistance(animal,state.mouse)<=1;
}
export function rustleSquares(state:GameState,visible:ReadonlySet<string>):Point[]{
  return [...state.snakes,...(state.prey??[]),...state.competitors??[]].filter(p=>p.ambush&&!playerDetects(state,p)&&state.turn===p.ambush.start&&visible.has(key(p))).map(p=>({x:p.x,y:p.y}));
}
