import { act,key,levelOf,newGame,passable,visibleTiles,chargeTargets,planSnakes } from '../src/game/engine';
import { decodeSave } from '../src/game/storage';
import type { ActorRole,GameState,Point } from '../src/game/types';
export function refreshThicketFog(s:GameState){s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();}
export function thicketScene(species:'hedgehog'|'badger'|'moose',role:ActorRole=species==='badger'?'prey':species==='moose'?'competitor':'predator',blocked=false){
 for(let seed=734111;seed<734121;seed++){
  const initial=newGame(species,{version:12,difficulty:3,seeds:[seed,seed+111,seed+222]}),level=levelOf(initial);
  const target=role==='prey'?initial.prey!.find(p=>p.kind==='hedgehog'):role==='competitor'?initial.competitors![0]:initial.snakes[0];
  if(!target)continue;
  if(species==='hedgehog'&&level.snakes.find(p=>p.id===target.id)?.kind!=='fox')continue;
  const others=[...initial.snakes,...initial.prey??[],...initial.beetles,...initial.competitors??[]].filter(p=>p.id!==target.id);
  for(let y=2;y<level.height-2;y++)for(let x=2;x<level.width-4;x++){
   const player={x,y},at={x:x+1,y},behind={x:x+2,y};
   if(![player,at].every(p=>passable(level,p)&&level.tiles[p.y][p.x]!=='exit')||passable(level,behind)===blocked)continue;
   if(initial.food.some(p=>key(p)===key(player)||key(p)===key(at)))continue;
   if(others.some(p=>Math.max(Math.abs(p.x-x),Math.abs(p.y-y))<4)||others.some(p=>key(p)===key(behind)))continue;
   const s=structuredClone(initial);s.mouse=player;s.turn=1;
   const a=role==='prey'?s.prey!.find(p=>p.id===target.id)!:role==='competitor'?s.competitors![0]:s.snakes[0];Object.assign(a,at);
   if(species==='badger'&&role==='prey')Object.assign(a,{curlUntil:4,curlReadyTurn:5});
   if(role==='predator')Object.assign(a,{lastSeen:{...player},searchTurns:4,alert:true});
   refreshThicketFog(s);if(!decodeSave(JSON.stringify(s)))continue;
   if(species==='moose'&&!chargeTargets(s).some(p=>p.id===a.id))continue;
   if(species==='hedgehog'&&key(planSnakes(s)[0].to??{x:-1,y:-1})!==key(player))continue;
   const action=species==='hedgehog'?{type:'curl' as const}:species==='badger'?{type:'daze' as const,id:a.id,actor:role}:{type:'charge' as const,id:a.id,actor:role};
   const next=act(s,action);if(!next.accepted||next.state.status!=='playing'||!decodeSave(JSON.stringify(next.state)))continue;
   return {state:s,target:{id:a.id,actor:role},at,behind};
  }
 }
 throw Error('No real thicket scene: '+species+'/'+role+'/'+blocked);
}
export const toward=(from:Point,to:Point)=>({type:'move' as const,dx:to.x-from.x,dy:to.y-from.y});
