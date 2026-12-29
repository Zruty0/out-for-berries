import { newGame,levelOf,visibleTiles,planSnakes,planPrey,act,key } from '../src/game/engine';
import { decodeSave } from '../src/game/storage';
import type { GameState,Species,PredatorKind } from '../src/game/types';
const seeds=[734111,734222,734333];
const valid=(s:GameState)=>{s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();return !!decodeSave(JSON.stringify(s));};
export function predatorScene(species:Species,kind:PredatorKind):GameState{
  const original=newGame(species,{version:8,difficulty:10,seeds}),level=levelOf(original),actor=original.snakes.find(p=>level.snakes.find(d=>d.id===p.id)!.kind===kind)!;
  for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
    const s=structuredClone(original);s.mouse={x:actor.x+dx,y:actor.y+dy};
    if(!['ground','grass','tree'].includes(level.tiles[s.mouse.y]?.[s.mouse.x])||[...s.snakes,...s.prey??[]].some(p=>key(p)===key(s.mouse)))continue;
    s.snakes.find(p=>p.id===actor.id)!.facing='right';if(valid(s))return s;
  }throw Error('No visible '+species+'/'+kind+' scene');
}
export function rabbitPreyScene(species:'fox'|'owl'):GameState{
  const original=newGame(species,{version:8,difficulty:1,seeds}),level=levelOf(original),rabbit=original.prey!.find(p=>p.kind==='rabbit')!;
  for(let y=2;y<level.height-2;y++)for(let x=2;x<level.width-4;x++){
    const s=structuredClone(original),p=s.prey!.find(p=>p.id===rabbit.id)!;s.mouse={x,y};Object.assign(p,{x:x+2,y});
    if(![s.mouse,p].every(q=>['ground','grass'].includes(level.tiles[q.y][q.x]))||s.prey!.some(q=>q.id!==p.id&&(key(q)===key(p)||key(q)===key(s.mouse))))continue;
    const plan=planPrey(s).find(q=>q.id===p.id)!;
    if(plan.path?.length===2&&visibleTiles(s).has(key(p))&&valid(s))return s;
  }throw Error('No Rabbit prey scene');
}
export function falconScene(species:'squirrel'|'rabbit'):GameState{
  const original=newGame(species,{version:8,difficulty:7,seeds}),level=levelOf(original),id=level.snakes.find(p=>p.kind==='falcon')!.id;
  for(let y=2;y<level.height-2;y++)for(let x=2;x<level.width-2;x++){
    if(species==='squirrel'?level.tiles[y][x]!=='tree':!['ground','grass'].includes(level.tiles[y][x]))continue;
    for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
      const s=structuredClone(original);s.turn=1;s.mouse={x,y};const f=s.snakes.find(p=>p.id===id)!;Object.assign(f,{x:x-dx*3,y:y-dy*3,heading:{x:dx,y:dy},flightSteps:1});
      if(!['ground','grass','rock'].includes(level.tiles[f.y]?.[f.x])||s.snakes.some(p=>p.id!==id&&(Math.max(Math.abs(p.x-x),Math.abs(p.y-y))<=5||key(p)===key(f))))continue;
      if(!valid(s)||!visibleTiles(s).has(key(f)))continue;
      const plan=planSnakes(s).find(p=>p.id===id)!;if(!plan.arc?.some(p=>key(p)===key(s.mouse)))continue;
      if(act(s,{type:'wait'}).state.status!=='caught')continue;
      if(species==='squirrel'&&act(s,{type:'climb'}).state.status!=='playing')continue;
      return s;
    }
  }throw Error('No incoming Falcon '+species+' scene');
}
