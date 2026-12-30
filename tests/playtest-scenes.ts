import { apexScene } from './apex-scenes';
import { createEngine,act,key,levelOf,visibleTiles,wolfPath } from '../src/game/engine';
import { freshHunger,hungerLabel } from '../src/game/hunger';
import { reachableFoodCells } from '../src/game/food-return';
import { decodeSave } from '../src/game/storage';
import routes from '../calibration/playtest-v14/hungry-start-75.json' with { type:'json' };
import type { Action,GeneratedTrip } from '../src/game/types';
export function playtestApexScene(species:'wolf'|'bear',reserve=75){
 const s=apexScene(species);s.trip!.version=14;s.turn=(75-reserve)/3;s.hunger={...freshHunger(75),reserve,expense:s.turn};
 if(!decodeSave(JSON.stringify(s)))throw Error('Invalid v14 scene');return s;
}
export function playtestEnding(species:'wolf'|'bear',hungry=false){
 const proof=routes.results.find(r=>r.species===species&&r.trip.difficulty===1)!;
 const historical=createEngine(undefined,{historicalPlaytest:true});
 let s=historical.newGame(species,proof.trip as GeneratedTrip);const last=proof.actions.at(-1)! as Action;
 for(const a of proof.actions.slice(0,-1))s=historical.act(s,a as Action).state;
 if(hungry){for(let n=0;n<70&&hungerLabel(act(s,last).state)!=='Hungry';n++)s=act(s,{type:'wait'}).state;}
 const end=act(s,last).state;if(!decodeSave(JSON.stringify(end)))throw Error('Invalid v14 ending');return {before:s,action:last,state:end};
}
export function bearLargeScene(landing=false,coLocated=false){
 const s=playtestApexScene('bear'),l=levelOf(s),center={...s.mouse},deer=s.prey!.find(p=>p.kind==='deer')!,rabbit=s.prey!.find(p=>p.kind==='rabbit')!;
 const far=reachableFoodCells(l).filter(p=>Math.max(Math.abs(p.x-center.x),Math.abs(p.y-center.y))>3);
 const others=[...s.food,...s.prey!].filter(p=>p!==deer&&p!==rabbit);if(far.length<others.length)throw Error('No remote sites');others.forEach((p,i)=>Object.assign(p,far[i]));
 Object.assign(deer,{x:center.x+2,y:center.y});if(coLocated)Object.assign(s.food[0],{x:deer.x,y:deer.y});Object.assign(rabbit,{x:center.x+1,y:center.y-1});if(landing)s.mouse.x++;
 s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();if(!decodeSave(JSON.stringify(s)))throw Error('Invalid large-prey scene');return s;
}
export function wolfSightScene(){
 const s=playtestApexScene('wolf',75),l=levelOf(s);
 for(const p of reachableFoodCells(l))for(const [dx,dy]of [[0,-1],[1,0],[0,1],[-1,0]]){
  const first={x:p.x+dx,y:p.y+dy},second={x:p.x+2*dx,y:p.y+2*dy};
  if(l.tiles[first.y]?.[first.x]!=='tree'||!l.tiles[second.y]?.[second.x]||l.tiles[second.y][second.x]==='rock')continue;
  if([...s.food,...s.prey!].some(a=>key(a)===key(p)))continue;
  s.mouse={...p};s.seen=[...new Set([...s.seen,...visibleTiles(s),key(second)])].sort();
  const path=wolfPath(s,dx,dy);if(path?.length!==1||visibleTiles(s).has(key(second)))continue;
  if(!decodeSave(JSON.stringify(s)))throw Error('Invalid Wolf sight scene');return {state:s,dx,dy,first,second};
 }throw Error('No tree-shadow scene');
}
