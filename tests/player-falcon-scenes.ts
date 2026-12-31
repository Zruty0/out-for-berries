import { newGame,levelOf,visibleTiles,flightChoices } from '../src/game/engine';
import { key } from '../src/game/geometry';
import { decodeSave } from '../src/game/storage';
/** Only reposition existing generated identities; keep real v17 inventory and strict saves. */
export function playerFalconScene(mode:'double'|'arc'|'bend'='double'){
 const original=newGame('falcon',{version:17,difficulty:1,seeds:[835111,835222,835333]}),level=levelOf(original);
 const chosen=['mouse','rabbit','owl'].map(kind=>original.prey!.find(p=>p.kind===kind)!);
 for(let y=3;y<level.height-3;y++)for(let x=3;x<level.width-4;x++){
  const s=structuredClone(original),targets=mode==='arc'?[{x:x+2,y},{x:x+2,y:y-1},{x:x+2,y:y+1}]:[{x:x+1,y},{x:x+2,y},{x:x+3,y}];
  const occupied=new Set(s.prey!.filter(p=>!chosen.some(q=>q.id===p.id)).map(key));
  const required=[{x,y},...targets,{x:x+1,y:y-1},{x:x+2,y:y-1},{x:x+3,y:y-1}];
  if(!required.every(p=>!occupied.has(key(p))&&['ground','grass','rock'].includes(level.tiles[p.y][p.x]))||targets.some(p=>level.tiles[p.y][p.x]==='rock'))continue;
  s.mouse={x,y};s.turn=2;s.flight={heading:mode==='bend'?{x:1,y:-1}:{x:1,y:0},steps:1};
  for(let i=0;i<chosen.length;i++)Object.assign(s.prey!.find(p=>p.id===chosen[i].id)!,targets[i]);
  s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();
  const dx=mode==='arc'?1:2,dy=mode==='bend'?-1:0,choice=flightChoices(s).find(p=>p.dx===dx&&p.dy===dy);
  if(choice&&decodeSave(JSON.stringify(s)))return {state:s,choice,targets:chosen.map(p=>p.id)};
 }
 throw Error('No generated Falcon scene: '+mode);
}
