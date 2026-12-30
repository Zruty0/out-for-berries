import { competitorPassable } from './competitors';
import { FOOD_RETURN_DELAY, foodSite, reachableFoodCells } from './food-return';
import { key, tileAt } from './geometry';
import { predatorEats } from './encounter-rules';
import type { GameState, Level, Point, Quarry } from './types';
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const integer=(v:unknown,max=1_000_000_000):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max;
function validRef(q:Quarry,level:Level):boolean{
  return object(q)&&typeof q.id==='string'&&(q.actor==='competitor'?level.competitors?.some(p=>p.id===q.id):q.actor==='prey'?level.prey?.some(p=>p.id===q.id):q.actor==='predator'&&level.snakes.some(p=>p.id===q.id))===true;
}
/** Separate population equations: removed actors never count as food or pending meals. */
export function validEncounterState(state:GameState,level:Level):boolean{
  if(!level.competitors)return state.competitors===undefined&&state.foodReturns===undefined&&state.removedCompetitors===undefined&&state.removedPredators===undefined&&state.snakes.every(p=>p.quarry===undefined);
  if(!Array.isArray(state.competitors)||state.preyReturns!==undefined)return false;
  const removed=(ids:unknown,original:{id:string}[],living:{id:string}[])=>{
    if(ids!==undefined&&(!Array.isArray(ids)||!ids.every(id=>typeof id==='string'&&original.some(p=>p.id===id))))return false;
    const all=[...(ids as string[]??[]),...living.map(p=>p.id)];
    return all.length===original.length&&new Set(all).size===all.length;
  };
  if(!removed(state.removedCompetitors,level.competitors,state.competitors)||!removed(state.removedPredators,level.snakes,state.snakes))return false;
  if(state.removedPredators?.some(id=>state.species!=='rabbit'||level.snakes.find(p=>p.id===id)?.kind!=='fox'||!level.snakes.some(p=>p.kind==='wolf')))return false;
  if(state.removedCompetitors?.some(id=>!level.snakes.some(p=>predatorEats(p.kind!,level.competitors!.find(c=>c.id===id)!.kind))))return false;
  for(const p of state.competitors){
    if(!object(p)||!level.competitors.some(a=>a.id===p.id&&a.kind===p.kind)||!integer(p.x,level.width-1)||!integer(p.y,level.height-1)||!competitorPassable(level,p,p.kind)
      ||p.facing!==undefined&&p.facing!=='left'&&p.facing!=='right')return false;
    if(p.kind==='squirrel'?typeof p.climbed!=='boolean'||p.climbed&&tileAt(level,p)!=='tree':p.climbed!==undefined)return false;
    if(p.kind==='rabbit'?typeof p.boundRest!=='boolean'||state.turn===0&&p.boundRest:p.boundRest!==undefined)return false;
    if(p.kind==='deer'?!integer(p.vaultRest,3)||state.turn===0&&p.vaultRest!==0:p.vaultRest!==undefined)return false;
    const site=(q:unknown)=>object(q)&&integer(q.x,level.width-1)&&integer(q.y,level.height-1)&&competitorPassable(level,q as unknown as Point,p.kind);
    if(p.roamTarget!==undefined&&p.roamTarget!==null&&!site(p.roamTarget)||p.roamRecent!==undefined&&(!Array.isArray(p.roamRecent)||p.roamRecent.length>12||!p.roamRecent.every(site)))return false;
    if(p.ambush!==undefined){const a=p.ambush;if(p.kind!=='snake'||!object(a)||tileAt(level,p)!=='grass'||!integer(a.start,state.turn)||a.start<1||!integer(a.end,state.turn+7)||a.end<state.turn||a.end-a.start<3||a.end-a.start>7||typeof a.discovered!=='boolean'||p.ambushReadyTurn!==undefined)return false;}
    if(p.ambushReadyTurn!==undefined&&(p.kind!=='snake'||!integer(p.ambushReadyTurn,state.turn+2)))return false;
  }
  if(state.snakes.some(p=>{
    const q=p.quarry;if(q===undefined)return false;
    if(!validRef(q,level))return true;
    const hunter=level.snakes.find(a=>a.id===p.id)!.kind!;
    if(q.actor==='predator')return state.species!=='rabbit'||hunter!=='wolf'||level.snakes.find(a=>a.id===q.id)?.kind!=='fox';
    const victim=q.actor==='competitor'?level.competitors!.find(a=>a.id===q.id)!.kind:level.prey!.find(a=>a.id===q.id)!.kind;
    return !predatorEats(hunter,victim);
  }))return false;
  const stock=[...level.food,...level.prey??[],...level.beetles.map(p=>({...p,kind:'beetle'}))];
  if(state.foodReturns!==undefined&&(!Array.isArray(state.foodReturns)||state.foodReturns.length>stock.length||!state.foodReturns.every(p=>object(p)&&integer(p.readyTurn,state.turn+FOOD_RETURN_DELAY)&&stock.some(s=>s.id===p.id&&s.kind===p.kind))))return false;
  const foodIds=[...state.food,...state.beetles,...state.prey??[],...state.foodReturns??[]].map(p=>p.id);
  if(new Set(foodIds).size!==foodIds.length)return false;
  const occupants=[state.mouse,...state.competitors,...state.snakes,...state.prey??[],...state.beetles];
  // A caught player may share only the capturing predator's cell.
  const cells=occupants.slice(state.status==='caught'?1:0).map(key);
  if(new Set(cells).size!==cells.length)return false;
  const reachable=new Set(reachableFoodCells(level).map(key));
  return state.food.every(p=>foodSite(level,p,p.kind)&&reachable.has(key(p)));
}
