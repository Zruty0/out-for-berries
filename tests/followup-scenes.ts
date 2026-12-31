import { newGame,levelOf,visibleTiles,key,passable,snakeSeesMouse,predatorName } from '../src/game/engine';
import { decodeSave } from '../src/game/storage';
/** Reposition only existing generated identities; keep inventory, nutrition and save validation real. */
export function apexFoodScene(species:'wolf'|'bear',climbed=false){
 const s=newGame(species,{version:15,difficulty:1,seeds:[835111,835222,835333]}),l=levelOf(s),kind=species==='wolf'?'fox':'squirrel',prey=s.prey!.find(p=>p.kind===kind)!;
 const occupied=new Set([...s.food,...s.prey!.filter(p=>p!==prey),...s.beetles,...s.snakes,...s.competitors??[]].map(key));
 for(let y=1;y<l.height-1;y++)for(let x=1;x<l.width-3;x++){
  const player={x,y},step={x:x+1,y},target={x:x+(species==='wolf'?1:2),y};
  if(![player,step,target].every(p=>passable(l,p)&&l.tiles[p.y][p.x]!=='exit'&&!occupied.has(key(p))))continue;
  if(climbed&&l.tiles[target.y][target.x]!=='tree')continue;
  s.mouse=player;Object.assign(prey,target);if(species==='bear')prey.climbed=climbed;
  if(!visibleTiles(s).has(key(target)))continue;
  s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();
  if(!decodeSave(JSON.stringify(s)))continue;
  return {state:s,target:prey.id,step};
 }
 throw Error('No valid generated apex food scene: '+species+'/'+climbed);
}
export function hiddenSnakeScene(){
 const s=newGame('snake',{version:15,difficulty:3,seeds:[835111,835222,835333]}),l=levelOf(s),hunter=s.snakes[0];
 const occupied=new Set([...s.food,...s.prey??[],...s.beetles,...s.snakes.filter(p=>p!==hunter),...s.competitors??[]].map(key));
 for(let y=1;y<l.height-1;y++)for(let x=1;x<l.width-4;x++){
  const player={x,y},at={x:x+3,y};if(l.tiles[y][x]!=='grass'||!passable(l,at)||l.tiles[y][x+3]==='exit'||occupied.has(key(player))||occupied.has(key(at)))continue;
  s.mouse=player;Object.assign(hunter,at,{lastSeen:{...player},alert:true,searchTurns:4});s.hidden=false;
  if(!snakeSeesMouse(s,hunter)||!visibleTiles(s).has(key(hunter)))continue;
  s.hidden=true;s.turn=1;s.stillTurns=1;s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();
  if(decodeSave(JSON.stringify(s)))return {state:s,name:predatorName(s,hunter),hunter};
 }
 throw Error('No hidden Snake tracking scene');
}
