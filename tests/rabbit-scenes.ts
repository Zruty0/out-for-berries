import { newGame,act,levelOf,boundPath,visibleTiles,key } from '../src/game/engine';
import { prepareTrip } from '../src/game/prepare-trip';
import { decodeSave } from '../src/game/storage';
import type { Action,GameState,Species } from '../src/game/types';

/** Stored-state control fixture; it is not a foraging or difficulty certificate. */
export function rabbitBoundScene(version:6|7|8=8):{state:GameState;action:Extract<Action,{type:'bound'}>} {
  const trip=prepareTrip({species:'rabbit',difficulty:1,baseSeed:9271227,exclude:[]});
  const original=newGame('rabbit',{...trip,version}),level=levelOf(original);
  for(const f of original.food){
    const state=structuredClone(original);state.mouse={x:f.x-1,y:f.y};
    if(level.tiles[state.mouse.y]?.[state.mouse.x]!=='grass'&&level.tiles[state.mouse.y]?.[state.mouse.x]!=='ground')continue;
    if([...state.snakes,...state.food].some(p=>key(p)===key(state.mouse)))continue;
    const action={type:'bound' as const,dx:2,dy:0},path=boundPath(state,2,0);
    if(!path||!path.every(p=>state.food.some(food=>key(food)===key(p))))continue;
    state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();
    const after=act(state,action).state;
    if(after.status==='playing'&&act(after,{type:'wait'}).state.status==='playing'&&decodeSave(JSON.stringify(state)))return {state,action};
  }
  throw Error('Missing double-forage Bound fixture');
}
export function visibleFoodScene(species:Species,kinds:readonly string[]):GameState {
  const original=newGame(species,prepareTrip({species,difficulty:1,baseSeed:9271227,exclude:[]})),level=levelOf(original);
  for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++){
    if(!['ground','grass'].includes(level.tiles[y][x])||[...original.snakes,...original.food,...original.prey??[]].some(p=>p.x===x&&p.y===y))continue;
    const s=structuredClone(original);s.mouse={x,y};const visible=visibleTiles(s);
    if(!kinds.every(k=>s.food.some(f=>f.kind===k&&visible.has(key(f)))))continue;
    s.seen=[...new Set([...s.seen,...visible])].sort();if(decodeSave(JSON.stringify(s)))return s;
  }
  throw Error('Missing '+species+' food-art fixture');
}
