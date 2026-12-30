import { key, neighbors, passable, tileAt } from './geometry';
import type { Food, FoodKind, GameState, Level, Point, Prey } from './types';
export const FOOD_RETURN_DELAY=3;
export function queueFoodReturn(state:GameState,id:string):boolean {
  const item=state.food.find(p=>p.id===id)??state.prey?.find(p=>p.id===id)??state.beetles.find(p=>p.id===id);
  if(!item)return false;
  const kind:FoodKind='kind'in item?item.kind:'beetle';
  state.food=state.food.filter(p=>p.id!==id);state.beetles=state.beetles.filter(p=>p.id!==id);
  if(state.prey)state.prey=state.prey.filter(p=>p.id!==id);
  (state.foodReturns??=[]).push({id,kind,readyTurn:state.turn+FOOD_RETURN_DELAY});
  return true;
}
export function reachableFoodCells(level:Level):Point[]{
  const queue=[level.start],seen=new Set([key(level.start)]);
  for(let i=0;i<queue.length;i++)for(const p of neighbors(queue[i]))if(passable(level,p)&&tileAt(level,p)!=='exit'&&!seen.has(key(p))){seen.add(key(p));queue.push(p);}
  return queue;
}
export const foodSite=(level:Level,p:Point,kind:FoodKind):boolean=>passable(level,p)&&tileAt(level,p)!=='exit'
  &&(!['shoots','clover','dandelion','leaves','twigs'].includes(kind)||tileAt(level,p)==='grass');
/** Same original identity/value. No meal can return during its eating turn, or under the player. */
export function returnFood(state:GameState,level:Level,visible:ReadonlySet<string>):void {
  if(state.status!=='playing'||!state.foodReturns?.some(p=>p.readyTurn<=state.turn))return;
  const occupied=new Set([state.mouse,...state.snakes,...state.competitors??[],...state.food,...state.beetles,...state.prey??[]].map(key));
  const sites=reachableFoodCells(level).filter(p=>!visible.has(key(p))&&!occupied.has(key(p)));
  const waiting:NonNullable<GameState['foodReturns']>=[];
  for(const item of state.foodReturns){
    const eligible=sites.filter(p=>!occupied.has(key(p))&&foodSite(level,p,item.kind));
    if(item.readyTurn>state.turn||!eligible.length){waiting.push(item);continue;}
    let hash=state.turn;for(const c of item.id)hash=(Math.imul(hash,31)+c.charCodeAt(0))>>>0;
    const at=eligible[hash%eligible.length];occupied.add(key(at));
    if(item.kind==='beetle')state.beetles.push({id:item.id,...at,facing:'left'});
    else if(level.prey?.some(p=>p.id===item.id)){
      const kind=item.kind as Prey['kind'];
      (state.prey??=[]).push({id:item.id,kind,...at,facing:'left',...(kind==='squirrel'?{climbed:false}:kind==='rabbit'?{boundRest:false}:kind==='deer'?{vaultRest:0}:{})});
    }else state.food.push({id:item.id,kind:item.kind as Food['kind'],...at});
  }
  if(waiting.length)state.foodReturns=waiting;else delete state.foodReturns;
}
