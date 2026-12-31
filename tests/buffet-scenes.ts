import { newGame,levelOf,visibleTiles,key,canMove,grabTargets } from '../src/game/engine';
import { decodeSave } from '../src/game/storage';
/** Find an actual generated cluster, without moving or adding any food. */
export function buffetScene(){
 const state=newGame('bear',{version:16,difficulty:1,seeds:[835111,835222,835333]}),level=levelOf(state);
 const occupied=new Set([...state.food,...state.prey??[],...state.competitors??[]].map(key)),prey=new Set(state.prey!.map(key));
 const forage=new Map(state.food.map(p=>[key(p),p]));
 for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++){
  if(occupied.has(x+','+y)||level.tiles[y][x]==='rock'||level.tiles[y][x]==='exit')continue;
  state.mouse={x,y};
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const to={x:x+dx,y:y+dy};if(!canMove(state,dx,dy)||level.tiles[to.y][to.x]==='exit')continue;
   const cells=[to,...grabTargets({...state,mouse:to})];if(cells.some(p=>prey.has(key(p))))continue;
   const foods=[...new Set(cells.map(key))].flatMap(k=>forage.has(k)?[forage.get(k)!]:[]);if(foods.length<2)continue;
   state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();
   if(decodeSave(JSON.stringify(state)))return {state,foods,dx,dy,direction:dx===1?'east':dx===-1?'west':dy===1?'south':'north'};
  }
 }
 throw Error('No generated buffet cluster');
}
