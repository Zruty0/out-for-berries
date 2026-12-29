import { newGame,levelOf,visibleTiles,visibleAnimal,neighbors,passable,key,act,planPrey,planSnakes } from '../src/game/engine';
import { decodeSave } from '../src/game/storage';
import type { GameState } from '../src/game/types';
const seeds=[734111,734222,734333];
const fog=(s:GameState)=>{s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();};
export function foxDistractScene(version:3|8|9=9,predator=false):{state:GameState;id:string;actor:'prey'|'predator'}{
  const initial=newGame('fox',{version,difficulty:predator?2:1,seeds}),level=levelOf(initial);
  const target=predator?initial.snakes[0]:initial.prey!.find(p=>p.kind==='mouse')!,actor=predator?'predator':'prey';
  for(const p of neighbors(target)){
    if(!passable(level,p)||level.tiles[p.y][p.x]==='exit'||[...initial.snakes,...initial.prey!].some(a=>key(a)===key(p)))continue;
    const state=structuredClone(initial);state.mouse=p;fog(state);
    if(predator){state.snakes[0].lastSeen={...p};state.snakes[0].alert=true;state.snakes[0].searchTurns=4;}
    if(!visibleAnimal(state,target)||!decodeSave(JSON.stringify(state)))continue;
    const next=act(state,{type:'distract',id:target.id,actor}).state;
    const before=(predator?planSnakes(state):planPrey(state)).find(a=>a.id===target.id)!,after=(predator?planSnakes(next):planPrey(next)).find(a=>a.id===target.id)!;
    if(after.to&&JSON.stringify(before.to)!==JSON.stringify(after.to)&&act(next,{type:'wait'}).state.status==='playing')return {state,id:target.id,actor};
  }throw Error('Missing visible Fox distraction fixture');
}
export function raccoonGrabScene():GameState{
  const initial=newGame('raccoon',{version:9,difficulty:1,seeds}),level=levelOf(initial);
  const mouse=initial.prey!.find(p=>p.kind==='mouse')!,snake=initial.prey!.find(p=>p.kind==='snake')!,beetle=initial.beetles[0],ids=new Set([mouse.id,snake.id,beetle.id]);
  for(const food of initial.food.filter(p=>p.kind==='berry')){
    const {x,y}=food,player={x:x-1,y},sites=[{x:x+1,y},{x,y:y-1},{x,y:y+1}];
    if(![food,player,...sites].every(p=>passable(level,p)&&level.tiles[p.y][p.x]!=='exit')||[...initial.prey!,...initial.beetles].some(a=>!ids.has(a.id)&&[food,player,...sites].some(p=>key(p)===key(a))))continue;
    const s=structuredClone(initial);s.mouse=player;Object.assign(s.prey!.find(p=>p.id===mouse.id)!,sites[0]);Object.assign(s.prey!.find(p=>p.id===snake.id)!,sites[1]);Object.assign(s.beetles[0],sites[2]);fog(s);
    if(decodeSave(JSON.stringify(s)))return s;
  }throw Error('Missing saved multi-Grab fixture');
}
