/** Presentation only: keep the engine's existing nearest-exit direction. */
const DIRECTIONS:Record<string,{arrow:string;label:string}>={
 N:{arrow:'↑',label:'Exit north'},NE:{arrow:'↗',label:'Exit northeast'},
 E:{arrow:'→',label:'Exit east'},SE:{arrow:'↘',label:'Exit southeast'},
 S:{arrow:'↓',label:'Exit south'},SW:{arrow:'↙',label:'Exit southwest'},
 W:{arrow:'←',label:'Exit west'},NW:{arrow:'↖',label:'Exit northwest'},
 Here:{arrow:'●',label:'Exit here'},
};
export const exitIndicator=(direction:string)=>DIRECTIONS[direction]??DIRECTIONS.Here;
