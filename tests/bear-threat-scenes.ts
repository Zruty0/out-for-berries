import { act,newGame,levelOf,planSnakes,visibleTiles,key,squareDistance,passable } from '../src/game/engine';
import { decodeSave } from '../src/game/storage';
import type { GameState } from '../src/game/types';
const cache=new Map<string,GameState>();
/** Real v18 geometry/inventory, with legal actor positions for a deterministic visible Grab. */
export function bearThreatScene(species:'rabbit'|'deer'|'moose',unseen=false):GameState{
 const ck=species+':'+unseen;if(cache.has(ck))return structuredClone(cache.get(ck)!);
 for(let seed=1;seed<=80;seed++){
  const base=newGame(species,{version:18,difficulty:6,seeds:[seed,seed+100,seed+200]}),level=levelOf(base);
  const definition=level.snakes.find(p=>p.kind==='bear');if(!definition)continue;
  for(let y=2;y<level.height-2;y++)for(let x=2;x<level.width-6;x++){
   const state=structuredClone(base),bear=state.snakes.find(p=>p.id===definition.id)!;
   const from={x,y},to={x:x+1,y},player={x:x+(unseen?4:2),y};
   const others=[...state.snakes.filter(p=>p.id!==bear.id),...state.competitors??[],...state.prey??[],...state.beetles];
   const clear=(p:{x:number;y:number})=>passable(level,p)&&level.tiles[p.y][p.x]!=='exit'&&!others.some(a=>key(a)===key(p));
   const region=Array.from({length:3},(_,dy)=>Array.from({length:5},(_,dx)=>({x:x+dx,y:y+dy-1}))).flat();
   if(!region.every(clear)||others.some(p=>squareDistance(from,p)<=4||squareDistance(player,p)<=4)||[from,to,player].some(p=>state.food.some(f=>key(f)===key(p))))continue;
   state.mouse=player;state.turn=1;Object.assign(bear,from,{lastSeen:{...player},searchTurns:4,alert:!unseen});
   state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();
   const plan=planSnakes(state).find(p=>p.id===bear.id)!;
   if(!plan.to||key(plan.to)!==key(to)||plan.arc?.length!==8||!decodeSave(JSON.stringify(state)))continue;
   const caught=act(state,unseen?{type:'bound',dx:-2,dy:0}:{type:'wait'}).state;
   if(unseen?(visibleTiles(state).has(key(bear))||caught.status!=='playing'||!caught.message.includes('Grab stops short')):caught.status!=='caught')continue;
   cache.set(ck,state);return structuredClone(state);
  }
 }
 throw Error('No Bear threat fixture for '+ck);
}
