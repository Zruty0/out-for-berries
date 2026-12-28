import { generateDirect, foodInventory, profileFor } from '../calibration/direct-generator';
import type { DirectMap } from '../calibration/direct-generator';
import { foodValue, validateMap } from '../calibration/generator';
import { random, shuffle } from '../calibration/random';
import { generateSquirrel, squirrelInventory } from './squirrel-generator';
import { distance, key, neighbors, passable } from './geometry';
import type { FoodKind, Level, Point, Species, TreeKind } from './types';

export const WOODLAND_VERSION = 'woodland-roster-v1';
export const treePair = (level: number): readonly [TreeKind,TreeKind] =>
  ([['oak','pine'],['pine','birch'],['birch','oak']] as const)[(level-1)%3];
export function woodlandInventory(species: Species, width: number, height: number): Partial<Record<FoodKind,number>> {
  if (species === 'squirrel') return squirrelInventory(width,height);
  const base=foodInventory(species === 'mouse' ? 'mouse' : 'snake',width,height);
  if (species === 'fox') return { mouse:base.egg, squirrel:base.mouse, berry:base.lizard };
  if (species === 'owl') return { mouse:base.egg, squirrel:base.mouse, snake:base.lizard };
  return base;
}
export const woodlandProfile = (species: Species, level: number) => profileFor(species === 'squirrel' ? 'mouse' : species === 'fox' || species === 'owl' ? 'snake' : species,level);

function forest(level: Level, difficulty: number, seed: number, pair: readonly [TreeKind,TreeKind], refuges: boolean): void {
  const rng=random((seed ^ 0x12ad5f)>>>0), rocks:Point[]=[], ground:Point[]=[];
  for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++){
    const p={x,y}; if(level.tiles[y][x]==='rock')rocks.push(p); else if(level.tiles[y][x]==='ground')ground.push(p);
  }
  // Level identity controls the fraction; correlated spatial ranking preserves formations.
  const fraction=[.75,.25,.55,.85,.20][(difficulty-1)%5], phase=rng()*6;
  const field=(p:Point)=>Math.sin(p.x*.55+phase)+Math.cos(p.y*.38-phase);
  rocks.sort((a,b)=>field(b)-field(a));
  for(const p of rocks.slice(0,Math.max(2,Math.round(rocks.length*fraction))))level.tiles[p.y][p.x]='tree';
  if(refuges){
    const occupied=new Set([...level.food,...(level.prey??[]),...level.snakes.map(s=>s.start)].map(key));
    const sites=shuffle(ground.filter(p=>!occupied.has(key(p)) && distance(p,level.start)>0),rng);
    const count=Math.round((level.width-2)*(level.height-2)*.08);
    const trees:Point[]=[];
    for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++)if(level.tiles[y][x]==='tree')trees.push({x,y});
    // Prefer sites far from existing refuges along actual ground paths.
    const dist=new Map<string,number>(),queue=[...trees];
    for(const p of trees)dist.set(key(p),0);
    const spread=(q:Point[])=>{for(let i=0;i<q.length;i++)for(const p of neighbors(q[i])){
      const d=dist.get(key(q[i]))!+1;
      if(passable(level,p)&&d<(dist.get(key(p))??Infinity)){dist.set(key(p),d);q.push(p);}
    }};
    spread(queue);
    for(let n=0;n<count;n++){
      if(!sites.length)throw Error('Insufficient woodland refuges');
      let at=0;for(let i=1;i<sites.length;i++)if((dist.get(key(sites[i]))??Infinity)>(dist.get(key(sites[at]))??Infinity))at=i;
      const p=sites.splice(at,1)[0]; level.tiles[p.y][p.x]='tree';dist.set(key(p),0);spread([p]);
    }
  }
  const trees:Point[]=[];
  for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++)if(level.tiles[y][x]==='tree')trees.push({x,y});
  trees.sort((a,b)=>field(b)-field(a));
  level.treeSpecies=pair;level.treeKinds=Object.fromEntries(trees.map((p,i)=>[key(p),pair[i<Math.ceil(trees.length/2)?0:1]]));
}
export function generateWoodland(species: Species,difficulty:number,seed:number,pair=treePair(difficulty)):DirectMap {
  const base=species==='squirrel'?generateSquirrel(difficulty,seed):generateDirect(species==='mouse'?'mouse':'snake',difficulty,seed);
  const level=structuredClone(base.level), id='woodland-v3-'+species+'-'+difficulty+'-'+seed+'-'+pair.join('-');
  level.id=id;
  if(species==='fox'||species==='owl'){
    const former=[...level.food,...(level.prey??[])];level.food=[];level.prey=[];level.beetles=[];
    for(const [i,item] of former.entries()){
      if(species==='fox'&&item.kind==='lizard')level.food.push({x:item.x,y:item.y,id:id+':food:'+i,kind:'berry'});
      else level.prey.push({x:item.x,y:item.y,id:id+':prey:'+i,kind:item.kind==='egg'?'mouse':item.kind==='mouse'?'squirrel':'snake',...(item.kind==='mouse'?{climbed:false}:{})});
    }
    level.snakes=level.snakes.map((p,i)=>({...p,id:id+':predator:'+i,kind:species==='fox'?'wolf':'falcon'}));
    level.intro=species==='fox'?'Listen for prey beyond the leaves.':'Stay unseen to swoop. Trees shelter you from falcons.';
  }
  forest(level,difficulty,seed,pair,species==='fox'||species==='owl');
  // Falcons make long straight passes in their idle territory, not local loops.
  if(species==='owl')for(const p of level.snakes){
    const targets:Point[]=[];
    for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++)
      if(passable(level,{x,y}) && Math.abs(x-p.start.x)<=1 && distance({x,y},level.start)>=7)targets.push({x,y});
    targets.sort((a,b)=>distance(b,p.start)-distance(a,p.start));
    if(targets.length)p.patrol=[p.start,targets[0]];
  }
  const errors=validateMap(level);if(errors.length)throw Error(errors.join(', '));
  return {...base,species,level,foodValue:foodValue(level),rockCount:level.tiles.flat().filter(t=>t==='rock').length,
    grassCount:level.tiles.flat().filter(t=>t==='grass').length};
}
export function generateWoodlandTrip(species:Species,start:number,seeds:readonly number[]):DirectMap[]{
  if(!Number.isInteger(start)||start<1||start>98||seeds.length!==3||new Set(seeds).size!==3)throw Error('Invalid woodland trip');
  return seeds.map((seed,i)=>generateWoodland(species,start+i,seed,treePair(start)));
}
