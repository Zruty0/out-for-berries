import { newGame,act } from '../src/game/engine';
import { generateFalconTrip } from '../src/game/falcon-generator';
import { certifyTrip } from '../src/calibration/direct-viability';
import { decodeSave } from '../src/game/storage';
import { emptyProfile,UNLOCK_ANIMALS } from '../src/game/unlocks';
import type { GameState,Action } from '../src/game/types';
/** Mechanics suites explicitly start with every animal; unlock/reset suites opt out. No production bypass. */
export const allAnimalsProfile=()=>({...emptyProfile(),unlocked:[...UNLOCK_ANIMALS]});
const cache=new Map<string,{before:GameState;state:GameState;action:Action;actions:Action[]}>();
export function mouseEnding(difficulty=1,base=835111){
 const key=difficulty+':'+base,cached=cache.get(key);if(cached)return structuredClone(cached);
 for(let attempt=0;attempt<8;attempt++){
  const seed=base+attempt*333,trip={version:17 as const,difficulty,seeds:[seed,seed+111,seed+222]},proof=certifyTrip(generateFalconTrip('mouse',difficulty,trip.seeds),trip);
  if(proof.status!=='survived')continue;
  let s=newGame('mouse',trip);for(const a of proof.actions.slice(0,-1))s=act(s,a).state;
  const action=proof.actions.at(-1)!,state=act(s,action).state;
  if(state.status!=='won'||!decodeSave(JSON.stringify(s))||!decodeSave(JSON.stringify(state)))throw Error('Invalid Mouse victory scene');
  const result={before:s,state,action,actions:proof.actions};cache.set(key,result);return structuredClone(result);
 }
 throw Error('No Mouse victory scene');
}
