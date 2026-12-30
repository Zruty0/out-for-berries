import { newGame,levelOf,visibleTiles,act,key } from '../src/game/engine';
import { reachableFoodCells } from '../src/game/food-return';
import { decodeSave } from '../src/game/storage';
import { prepareTrip } from '../src/game/prepare-trip';
import { generateApexTrip } from '../src/game/apex-generator';
import { certifyApex } from '../src/game/apex-certificate';
import { HUNGER_INITIAL } from '../src/game/hunger';
import type { GameState,Action } from '../src/game/types';
export function setReserve(s:GameState,reserve:number){s.turn=HUNGER_INITIAL-reserve;s.hunger={entry:HUNGER_INITIAL,reserve,expense:s.turn,overflow:0};}
export function apexScene(species:'wolf'|'bear',reserve=119){
 for(let seed=835111;seed<835131;seed++){
  const s=newGame(species,{version:13,difficulty:1,seeds:[seed,seed+111,seed+222]}),level=levelOf(s),sites=reachableFoodCells(level);
  for(const center of sites){
   const patch=sites.filter(p=>p.x>=center.x-1&&p.x<=center.x+2&&p.y>=center.y-1&&p.y<=center.y+2&&['grass','ground'].includes(level.tiles[p.y][p.x]));
   if(patch.length!==16)continue;
   s.mouse={...center};setReserve(s,reserve);
   const selected=species==='wolf'?s.prey!.slice(0,2):[...s.food,...s.prey!].slice(0,8);
   const meals=species==='wolf'?[{x:center.x+1,y:center.y+1},{x:center.x+2,y:center.y+2}]:[-1,0,1].flatMap(dx=>[-1,0,1].map(dy=>({x:center.x+1+dx,y:center.y+dy}))).filter(p=>key(p)!==key(center));
   const far=sites.filter(p=>Math.max(Math.abs(p.x-center.x),Math.abs(p.y-center.y))>3),others=[...s.food,...s.prey!].filter(p=>!selected.includes(p));
   if(far.length<others.length)continue;
   others.forEach((p,i)=>Object.assign(p,far[i]));selected.forEach((p,i)=>Object.assign(p,meals[i]));
   s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();if(!decodeSave(JSON.stringify(s)))throw Error('Invalid apex scene '+species);
   return s;
  }
 }
 throw Error('No apex scene '+species);
}
export function apexEnding(species:'wolf'|'bear',hungry=false){
 const trip=prepareTrip({species,difficulty:1,baseSeed:835111,exclude:[]}),proof=certifyApex(generateApexTrip(species,1,trip.seeds),trip);if(proof.status!=='survived')throw Error('No ending witness');
 let s=newGame(species,trip);const last=proof.actions.at(-1)!;
 for(const a of proof.actions.slice(0,-1))s=act(s,a).state;
 if(hungry)while(s.hunger!.reserve>=119)s=act(s,{type:'wait'}).state;
 const next=act(s,last).state;if(!decodeSave(JSON.stringify(next)))throw Error('Invalid ending');
 return {before:s,action:last as Action,state:next};
}
