import type { GameState } from './types';
/** Count actual NPC opportunities, not the Wolf's extra world resolutions. */
export const npcTurn=(state:GameState):number=>state.npcTurn??state.turn;
