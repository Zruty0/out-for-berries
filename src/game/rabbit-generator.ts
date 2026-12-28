import { DEFAULT_KNOBS, generateDirect, profileFor } from '../calibration/direct-generator';
import type { DirectMap } from '../calibration/direct-generator';
import { foodValue, validateMap } from '../calibration/generator';
import { random, shuffle } from '../calibration/random';
import { generateSqueezeWoodlandTrip } from './squeeze-generator';
import { treePair } from './woodland-generator';
import { key } from './geometry';
import type { Point, Species, TreeKind } from './types';

export const RABBIT_VERSION='meadow-rabbit-v1';
// Independent v6 Rabbit profile. Never change the frozen direct/woodland defaults.
const KNOBS={...DEFAULT_KNOBS,rocks:[.08,.10,.12,.07,.11],grass:[.72,.68,.64,.76,.70]};
export const rabbitProfile=(difficulty:number)=>profileFor('mouse',difficulty,KNOBS);
export function rabbitInventory(width:number,height:number){
  const scale=width*height/192;
  return {shoots:Math.round(30*scale),clover:Math.round(20*scale),dandelion:Math.round(8*scale)};
}
function generateRabbit(difficulty:number,seed:number,pair:readonly [TreeKind,TreeKind]):DirectMap{
  const base=generateDirect('mouse',difficulty,seed,KNOBS),level=base.level;
  const id='rabbit-v6-'+difficulty+'-'+seed+'-'+pair.join('-'),rng=random((seed^0x39b752)>>>0);
  level.id=id;level.name='Meadow '+difficulty;level.subtitle='Meadow and woodland edge';
  level.intro='Fresh greens along the trail.';level.food=[];level.beetles=[];delete level.prey;
  // Same fixed fox/owl behavior as Squirrel, sharing—not adding to—the total predator budget.
  level.snakes=level.snakes.map((p,i)=>({...p,id:'r'+difficulty+':'+seed+':predator:'+i,kind:i%2?'owl':'fox'}));
  const rocks:Point[]=[];
  for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++)if(level.tiles[y][x]==='rock')rocks.push({x,y});
  const edge=(p:Point)=>Math.min(p.x,p.y,level.width-1-p.x,level.height-1-p.y);
  const trees=shuffle(rocks,rng).sort((a,b)=>edge(a)-edge(b)).slice(0,Math.max(2,Math.round(rocks.length*.5)));
  level.treeSpecies=pair;level.treeKinds={};
  trees.forEach((p,i)=>{level.tiles[p.y][p.x]='tree';level.treeKinds![key(p)]=pair[i<Math.ceil(trees.length/2)?0:1];});
  const occupied=new Set([level.start,...level.exits,...level.snakes.map(p=>p.start)].map(key));
  const sectors:Point[][]=Array.from({length:9},()=>[]);
  for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++)if(level.tiles[y][x]==='grass'&&!occupied.has(key({x,y}))){
    const col=Math.min(2,Math.floor((x-1)*3/(level.width-2))),row=Math.min(2,Math.floor((y-1)*3/(level.height-2)));
    sectors[row*3+col].push({x,y});
  }
  const buckets=shuffle(sectors.map(s=>shuffle(s,rng)),rng),sites:Point[]=[];
  while(buckets.some(b=>b.length))for(const bucket of buckets){const p=bucket.pop();if(p)sites.push(p);}
  const inventory=rabbitInventory(level.width,level.height);
  const kinds=shuffle((['shoots','clover','dandelion'] as const).flatMap(kind=>Array.from({length:inventory[kind]},()=>kind)),rng);
  if(kinds.length>sites.length)throw Error('Insufficient meadow forage sites');
  level.food=kinds.map((kind,i)=>({...sites[i],kind,id:'r'+difficulty+':'+seed+':food:'+i}));
  const errors=validateMap(level);if(errors.length)throw Error(errors.join(', '));
  return {...base,species:'rabbit',level,foodValue:foodValue(level),rockCount:level.tiles.flat().filter(t=>t==='rock').length,
    grassCount:level.tiles.flat().filter(t=>t==='grass').length};
}
/** v6 adds Rabbit only. Existing animals retain byte-for-byte v5 map construction. */
export function generateMeadowTrip(species:Species,start:number,seeds:readonly number[]):DirectMap[]{
  if(species!=='rabbit')return generateSqueezeWoodlandTrip(species,start,seeds);
  if(!Number.isInteger(start)||start<1||start>98||seeds.length!==3||new Set(seeds).size!==3)throw Error('Invalid meadow trip');
  return seeds.map((seed,i)=>generateRabbit(start+i,seed,treePair(start)));
}
