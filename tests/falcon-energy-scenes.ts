import {act,newGame,levelOf} from '../src/game/engine';
import {falconEnergyCapacity} from '../src/game/falcon-energy';
import {certifyFalcon} from '../src/game/falcon-certificate';
import {generateBearTrip} from '../src/game/bear-generator';
import {decodeSave} from '../src/game/storage';
import {playerFalconScene} from './player-falcon-scenes';
import type {GameState} from '../src/game/types';
export const energyTrip={version:19 as const,difficulty:1,seeds:[835111,835222,835333]};
export function remainingScene(state:GameState,remaining:number):GameState{
 const next=structuredClone(state),turn=falconEnergyCapacity(levelOf(next))-remaining,delta=turn-next.turn;
 for(const p of [...next.prey??[],...next.competitors??[],...next.snakes]){if(p.ambush){p.ambush.start+=delta;p.ambush.end+=delta;}if(p.ambushReadyTurn!==undefined)p.ambushReadyTurn+=delta;}
 next.turn=turn;if(!decodeSave(JSON.stringify(next)))throw Error('Invalid remaining-energy fixture');return next;
}
export function energyScene(mode:'double'|'arc'|'bend'='double',remaining?:number){
 const scene=playerFalconScene(mode);scene.state.trip!.version=19;
 if(remaining!==undefined)scene.state=remainingScene(scene.state,remaining);
 if(!decodeSave(JSON.stringify(scene.state)))throw Error('Invalid energy fixture');return scene;
}
export function energyExitScene(index=0){
 const proof=certifyFalcon(generateBearTrip('falcon',1,energyTrip.seeds),energyTrip);if(proof.status!=='survived')throw Error('No energy certificate');let s=newGame('falcon',energyTrip);
 for(const action of proof.actions){const next=act(s,action).state;if(s.levelIndex===index&&(next.status==='between'||next.status==='won'))return {state:remainingScene(s,1),action};s=next;}
 throw Error('No exit fixture');
}
