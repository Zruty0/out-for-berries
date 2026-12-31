import { newGame,levelOf,visibleTiles,flightChoices } from '../src/game/engine';
import { key } from '../src/game/geometry';
import { decodeSave } from '../src/game/storage';
/** Only reposition existing generated identities; keep real v17 inventory and strict saves. */
export function playerFalconScene(mode:'double'|'arc'|'bend'='double'){
 const original=newGame('falcon',{version:17,difficulty:1,seeds:[835111,835222,835333]}),level=levelOf(original);
 const chosen=['mouse','rabbit','owl'].map(kind=>original.prey!.find(p=>p.kind===kind)!);
 for(let y=3;y<level.height-3;y++)for(let x=3;x<level.width-4;x++){
  const s=structuredClone(original),targets=mode==='arc'?[{x:x+2,y},{x:x+2,y:y-1},{x:x+2,y:y+1}]:[{x:x+1,y},{x:x+2,y},{x:x+3,y}];
  const occupied=new Set(s.prey!.filter(p=>!chosen.some(q=>q.id===p.id)).map(key));
  const required=[{x,y},...targets,{x:x+1,y:y-1},{x:x+2,y:y-1},{x:x+3,y:y-1}];
  if(!required.every(p=>!occupied.has(key(p))&&['ground','grass','rock'].includes(level.tiles[p.y][p.x]))||targets.some(p=>level.tiles[p.y][p.x]==='rock'))continue;
  s.mouse={x,y};s.turn=2;s.flight={heading:mode==='bend'?{x:1,y:-1}:{x:1,y:0},steps:1};
  for(let i=0;i<chosen.length;i++)Object.assign(s.prey!.find(p=>p.id===chosen[i].id)!,targets[i]);
  s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();
  const dx=mode==='arc'?1:2,dy=mode==='bend'?-1:0,choice=flightChoices(s).find(p=>p.dx===dx&&p.dy===dy);
  if(choice&&decodeSave(JSON.stringify(s)))return {state:s,choice,targets:chosen.map(p=>p.id)};
 }
 throw Error('No generated Falcon scene: '+mode);
}
export function playerFalconTreeScene(){
 const state=newGame('falcon',{version:17,difficulty:1,seeds:[835111,835222,835333]}),level=levelOf(state),occupied=new Set(state.prey!.map(key));
 for(let y=2;y<level.height-2;y++)for(let x=2;x<level.width-2;x++){
  if(level.tiles[y][x]!=='tree'||occupied.has(x+','+y)||occupied.has((x-1)+','+y))continue;
  state.mouse={x:x-1,y};state.turn=2;state.flight={heading:null,steps:0};state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();
  const choice=flightChoices(state).find(p=>p.dx===1&&p.dy===0);if(choice&&decodeSave(JSON.stringify(state)))return {state,choice};
 }
 throw Error('No generated tree hover');
}
export function playerFalconOwlScene(){
 const state=newGame('falcon',{version:17,difficulty:1,seeds:[835111,835222,835333]}),level=levelOf(state),owl=state.prey!.find(p=>p.kind==='owl')!,occupied=new Set(state.prey!.filter(p=>p!==owl).map(key));
 for(let y=2;y<level.height-2;y++)for(let x=2;x<level.width-5;x++){
  if(![0,1,2,3,4].every(dx=>!occupied.has((x+dx)+','+y)&&['ground','grass'].includes(level.tiles[y][x+dx])))continue;
  state.mouse={x,y};Object.assign(owl,{x:x+3,y});state.turn=2;state.flight={heading:null,steps:0};state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();
  if(decodeSave(JSON.stringify(state)))return {state,owl:owl.id};
 }
 throw Error('No generated Owl observation scene');
}
export function playerFalconShelteredScene(kind:'owl'|'squirrel'){
 const state=newGame('falcon',{version:17,difficulty:1,seeds:[835111,835222,835333]}),level=levelOf(state),safe=state.prey!.find(p=>p.kind===kind)!,occupied=new Set(state.prey!.filter(p=>p!==safe).map(key));
 for(let y=2;y<level.height-2;y++)for(let x=3;x<level.width-2;x++){
  if(level.tiles[y][x]!=='tree'||[0,-1,-2].some(dx=>occupied.has((x+dx)+','+y)))continue;
  state.mouse={x:x-2,y};Object.assign(safe,{x,y},kind==='squirrel'?{climbed:true}:{});state.turn=2;state.flight={heading:null,steps:0};state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();
  const choice=flightChoices(state).find(p=>p.dx===1&&p.dy===0);if(choice&&decodeSave(JSON.stringify(state)))return {state,choice};
 }
 throw Error('No generated sheltered '+kind+' scene');
}
