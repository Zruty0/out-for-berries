import {newGame,levelOf,visibleTiles,key,passable,neighbors,tallyScore,act} from '../src/game/engine';
import {decodeSave} from '../src/game/storage';
import type {GameState,Point} from '../src/game/types';
export function permanentPredatorScene():{before:GameState;after:GameState}{
 for(let seed=1;seed<80;seed++){
  const s=newGame('rabbit',{version:11,difficulty:8,seeds:[seed,seed+100,seed+200]}),l=levelOf(s);
  const wolf=s.snakes.find(p=>l.snakes.find(a=>a.id===p.id)?.kind==='wolf'),fox=s.snakes.find(p=>l.snakes.find(a=>a.id===p.id)?.kind==='fox');if(!wolf||!fox)continue;
  const occupied=new Set([...s.competitors??[],...s.snakes.filter(p=>p!==wolf&&p!==fox)].map(key));
  const sites=l.tiles.flatMap((r,y)=>r.flatMap((_,x)=>{const p={x,y};return passable(l,p)&&y>0&&!occupied.has(key(p))&&Math.max(Math.abs(x-s.mouse.x),Math.abs(y-s.mouse.y))>6?[p]:[];}));
  const from=sites.find(p=>sites.some(q=>q.x===p.x+1&&q.y===p.y));if(!from)continue;
  wolf.x=from.x;wolf.y=from.y;fox.x=from.x+1;fox.y=from.y;
  wolf.lastSeen={x:fox.x,y:fox.y};wolf.quarry={id:fox.id,actor:'predator'};s.snakes=[wolf,...s.snakes.filter(p=>p!==wolf)];
  s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();const after=act(s,{type:'wait'}).state;
  if(!after.removedPredators?.includes(fox.id))continue;
  if(!decodeSave(JSON.stringify(s))||!decodeSave(JSON.stringify(after)))throw Error('Invalid permanent predator scene');
  return {before:s,after};
 }throw Error('No Wolf/Fox scene');
}
/** A real generated v11 save, with its original identity/price budgets and only one uneaten berry. */
export function competitorScene():GameState {
 for(let seed=1;seed<80;seed++){
  const s=newGame('fox',{version:11,difficulty:3,seeds:[seed,seed+100,seed+200]}),l=levelOf(s),c=s.competitors![0];
  if(c.kind!=='raccoon')continue;
  const berry=s.food.find(p=>p.kind==='berry')!;
  for(const p of [...s.food,...s.prey??[]])if(p.id!==berry.id)s.tally[p.kind]=(s.tally[p.kind]??0)+1;
  s.tally.beetle+=s.beetles.length;s.prey=[];s.beetles=[];s.food=[berry];s.levelScore=tallyScore(s.tally,l);
  const points:Point[]=l.tiles.flatMap((row,y)=>row.flatMap((_,x)=>passable(l,{x,y})&&y>l.height/2&&x>1&&y<l.height-2&&x<l.width-3?[{x,y}]:[]));
  const origin=points.find(p=>[{x:p.x+1,y:p.y},{x:p.x+2,y:p.y},...neighbors(p)].every(q=>passable(l,q)&&l.tiles[q.y][q.x]!=='tree')&&s.snakes.every(a=>Math.max(Math.abs(p.x-a.x),Math.abs(p.y-a.y))>5));
  if(!origin)continue;
  s.mouse=origin;c.x=origin.x+1;c.y=origin.y;berry.x=origin.x+2;berry.y=origin.y;
  s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();
  if(!decodeSave(JSON.stringify(s)))throw Error('Invalid competitor fixture '+key(origin));
  return s;
 }
 throw Error('No competitor scene');
}
