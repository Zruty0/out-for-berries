import { newGame,levelOf,visibleTiles,key } from '../src/game/engine';
import type { GeneratedTrip } from '../src/game/types';

/** A real generated inventory, with the player at an unoccupied one-tree corner. */
export function treeCornerScene(version:GeneratedTrip['version']=15,open:'ground'|'grass'='grass',horizontal=true){
 for(let seed=835111;seed<835131;seed++){
  const state=newGame('wolf',{version,difficulty:1,seeds:[seed,835222,835333]}),level=levelOf(state);
  const occupied=new Set([...state.food,...state.prey??[],...state.beetles,...state.snakes,...state.competitors??[]].map(key));
  for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++)for(const dx of [-1,1])for(const dy of [-1,1]){
   const from={x,y},target={x:x+dx,y:y+dy},a=level.tiles[y]?.[target.x],b=level.tiles[target.y]?.[x];
   if(a!==(horizontal?'tree':open)||b!==(horizontal?open:'tree'))continue;
   if([from,target].some(p=>occupied.has(key(p))||!['ground','grass','tree'].includes(level.tiles[p.y]?.[p.x])))continue;
   state.mouse=from;state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();
   const legacy=structuredClone(state);
   legacy.seen=legacy.seen.filter(k=>{
    const [tx,ty]=k.split(',').map(Number);if(Math.abs(tx-x)!==1||Math.abs(ty-y)!==1)return true;
    const h=level.tiles[y][tx],v=level.tiles[ty][x];return !((h==='tree'&&['ground','grass'].includes(v))||(v==='tree'&&['ground','grass'].includes(h)));
   });
   return {state,legacy,target,dx,dy};
  }
 }
 throw Error('No one-tree corner fixture: '+version+'/'+open+'/'+horizontal);
}
