import { act,key,levelOf,neighbors,newGame,passable,planSnakes,visibleTiles } from '../src/game/engine';
import { decodeSave } from '../src/game/storage';
import type { GameState } from '../src/game/types';
export const refreshClimbFog=(s:GameState):void=>{s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();};
/** A real frozen/generated map with its original food/actors; only legal saved positions/memory change. */
export function raccoonClimbScene(version:9|10|11):GameState {
  const initial=newGame('raccoon',{version,difficulty:3,seeds:[734111,734222,734333]}),level=levelOf(initial);
  const wolf=initial.snakes[0];
  for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++){
    const tree={x,y};if(level.tiles[y][x]!=='tree')continue;
    for(const beside of neighbors(tree)){
      if(!passable(level,beside)||level.tiles[beside.y][beside.x]==='exit')continue;
      if([...initial.snakes.filter(p=>p.id!==wolf.id),...initial.prey??[],...initial.beetles,...initial.competitors??[]].some(p=>key(p)===key(tree)||key(p)===key(beside)))continue;
      const s=structuredClone(initial);s.mouse=tree;
      Object.assign(s.snakes[0],beside,{lastSeen:{...tree},searchTurns:4,alert:true});refreshClimbFog(s);
      if(!decodeSave(JSON.stringify(s))||key(planSnakes(s)[0].to??{x:-1,y:-1})!==key(tree))continue;
      const up=act(s,{type:'climb'}).state,wait=act(up,{type:'wait'}).state,down=act(wait,{type:'descend'}).state;
      if(up.status==='playing'&&wait.status==='playing'&&down.status==='playing'&&decodeSave(JSON.stringify(down)))return s;
    }
  }throw Error('No Raccoon tree/Wolf scene for v'+version);
}
