import {newGame,levelOf,visibleTiles,key,act,vaultPath,planSnakes} from '../src/game/engine';
import {decodeSave} from '../src/game/storage';
import {passable} from '../src/game/geometry';
import {interiorRock} from '../src/game/rock-rules';
import type {GameState} from '../src/game/types';
const fog=(s:GameState)=>{s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();};
export function deerVaultScene(tree=false):{state:GameState;dx:number;dy:number}{
 for(let seed=734111;seed<734151;seed++){
  const initial=newGame('deer',{version:10,difficulty:1,seeds:[seed,seed+111,seed+222]}),l=levelOf(initial);
  for(let y=1;y<l.height-1;y++)for(let x=1;x<l.width-1;x++)if(interiorRock(l,{x,y}))for(const [dx,dy]of[[1,0],[0,1],[-1,0],[0,-1]]){
   const from={x:x-dx,y:y-dy},to={x:x+dx,y:y+dy};
   if(!passable(l,from)||l.tiles[from.y][from.x]==='exit'||!passable(l,to)||(l.tiles[to.y][to.x]==='tree')!==tree||l.tiles[to.y][to.x]==='exit'||initial.snakes.some(p=>Math.max(Math.abs(p.x-from.x),Math.abs(p.y-from.y))<5))continue;
   const state=structuredClone(initial);state.mouse=from;fog(state);if(!vaultPath(state,dx*2,dy*2)||!decodeSave(JSON.stringify(state)))continue;
   let next=act(state,{type:'vault',dx:dx*2,dy:dy*2}).state;
   for(let i=0;i<3;i++)next=act(next,{type:'wait'}).state;
   if(next.status==='playing'&&decodeSave(JSON.stringify(next)))return {state,dx:dx*2,dy:dy*2};
  }
 }throw Error('Missing Deer Vault fixture');
}
export function bobcatRockScene():GameState{
 for(let seed=734111;seed<734121;seed++){
  const initial=newGame('bobcat',{version:10,difficulty:2,seeds:[seed,seed+111,seed+222]}),l=levelOf(initial),mouse=initial.prey!.find(p=>p.kind==='mouse')!;
  for(let y=2;y<l.height-2;y++)for(let x=3;x<l.width-2;x++)if(interiorRock(l,{x,y})){
   const from={x:x-1,y},wolf={x:x-2,y},prey={x:x+1,y};
   if(![from,wolf,prey].every(p=>passable(l,p)&&l.tiles[p.y][p.x]!=='exit')||initial.prey!.some(p=>p.id!==mouse.id&&[from,wolf,prey].some(q=>key(p)===key(q))))continue;
   const state=structuredClone(initial);state.mouse=from;Object.assign(state.snakes[0],wolf,{lastSeen:{...from},searchTurns:4,alert:true});Object.assign(state.prey!.find(p=>p.id===mouse.id)!,prey);fog(state);
   if(!decodeSave(JSON.stringify(state))||key(planSnakes(state)[0].to??{x:-1,y:-1})!==key(from))continue;
   const next=act(state,{type:'move',dx:1,dy:0}).state;if(next.status==='playing'&&decodeSave(JSON.stringify(next)))return state;
  }
 }throw Error('Missing Bobcat rock fixture');
}
