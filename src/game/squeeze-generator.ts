import { generateCurrentWoodlandTrip } from './woodland-population';
import { distance, key, neighbors, passable, tileAt } from './geometry';
import { validateMap } from '../calibration/generator';
import type { DirectMap } from '../calibration/direct-generator';
import type { Level, Point, Species } from './types';

export const SQUEEZE_VERSION='woodland-squeeze-v1';
export const OPENING_GAP_STEPS=6;
export interface SqueezeGap { a:Point; b:Point; rocks:[Point,Point] }
function candidates(level:Level):SqueezeGap[]{
  const result:SqueezeGap[]=[];
  for(let y=1;y<level.height-2;y++)for(let x=1;x<level.width-2;x++){
    const nw={x,y},ne={x:x+1,y},sw={x,y:y+1},se={x:x+1,y:y+1};
    result.push({a:nw,b:se,rocks:[ne,sw]},{a:ne,b:sw,rocks:[nw,se]});
  }
  return result;
}
export function squeezeGaps(level:Level):SqueezeGap[]{
  return candidates(level).filter(g=>passable(level,g.a)&&passable(level,g.b)&&g.rocks.every(p=>tileAt(level,p)==='rock'));
}
/** Cardinal reachability: squeezes are optional shortcuts, never mandatory escape/food gates. */
export function groundDistances(level:Level):Map<string,number>{
  const queue=[level.start],dist=new Map([[key(level.start),0]]);
  for(let i=0;i<queue.length;i++)for(const p of neighbors(queue[i])){
    if(passable(level,p)&&!dist.has(key(p))){dist.set(key(p),dist.get(key(queue[i]))!+1);queue.push(p);}
  }
  return dist;
}
const near=(dist:Map<string,number>,g:SqueezeGap)=>Math.min(dist.get(key(g.a))??Infinity,dist.get(key(g.b))??Infinity);
export const squeezeGapCount=(level:Level):number=>Math.max(3,Math.ceil(level.width*level.height/400));
function addMouseGaps(map:DirectMap):void{
  const level=map.level,protectedCells=new Set([level.start,...level.exits,...level.food,...level.beetles,...(level.prey??[]),
    ...level.snakes.flatMap(p=>[p.start,...p.patrol]),...map.escapeRoute].map(key));
  const occupied=new Set([...level.beetles,...(level.prey??[]),...level.snakes.map(p=>p.start)].map(key));
  const all=candidates(level),selected:SqueezeGap[]=[];
  let dist=groundDistances(level);
  const eligible=(g:SqueezeGap)=>[g.a,g.b].every(p=>passable(level,p)&&tileAt(level,p)!=='exit'&&!occupied.has(key(p)))
    &&g.rocks.every(p=>tileAt(level,p)==='rock'||!protectedCells.has(key(p))&&['ground','grass'].includes(tileAt(level,p)!));
  for(let n=0;n<squeezeGapCount(level);n++){
    const options=all.filter(g=>eligible(g)&&dist.has(key(g.a))&&dist.has(key(g.b))
      &&(n?selected.every(old=>distance(old.a,g.a)>=4):near(dist,g)<=OPENING_GAP_STEPS));
    const spread=(g:SqueezeGap)=>Math.min(...selected.map(old=>distance(old.a,g.a)));
    const edits=(g:SqueezeGap)=>g.rocks.filter(p=>tileAt(level,p)!=='rock').length;
    // First gap is easy to encounter; the others are spread over the map. Stable coordinate ties.
    options.sort((a,b)=>(n?spread(b)-spread(a):near(dist,a)-near(dist,b))||edits(a)-edits(b));
    let placed=false;
    for(const g of options.slice(0,96)){
      const before=g.rocks.map(p=>tileAt(level,p)!);
      for(const p of g.rocks)level.tiles[p.y][p.x]='rock';
      const after=groundDistances(level),removed=before.filter(t=>t!=='rock').length;
      if(after.size===dist.size-removed&&after.has(key(g.a))&&after.has(key(g.b))
        &&near(after,selected[0]??g)<=OPENING_GAP_STEPS){
        selected.push(g);for(const p of [g.a,g.b,...g.rocks])protectedCells.add(key(p));
        dist=after;placed=true;break;
      }
      g.rocks.forEach((p,i)=>{level.tiles[p.y][p.x]=before[i];});
    }
    if(!placed)throw Error('Insufficient connected Mouse squeeze gaps at map '+map.difficulty+' (placed '+n+')');
  }
  const errors=validateMap(level);if(errors.length)throw Error(errors.join(', '));
  level.id=level.id.replace('woodland-v4-','woodland-v5-');
  map.rockCount=level.tiles.flat().filter(t=>t==='rock').length;
  map.grassCount=level.tiles.flat().filter(t=>t==='grass').length;
}
/** v5 changes Mouse terrain only. Frozen v1–v4 maps and all other species' geometry stay untouched. */
export function generateSqueezeWoodlandTrip(species:Species,start:number,seeds:readonly number[]):DirectMap[]{
  const maps=generateCurrentWoodlandTrip(species,start,seeds);
  if(species==='mouse')for(const map of maps)addMouseGaps(map);
  return maps;
}
