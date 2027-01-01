import {act,newGame,levelOf,visibleTiles,canMove,boundPath,vaultPath,swoopPath,pouncePath,planSnakes,preySeesPlayer,flightChoices,key,squareDistance} from '../src/game/engine';
import {passable,tileAt} from '../src/game/geometry';
import {reachableFoodCells} from '../src/game/food-return';
import {decodeSave} from '../src/game/storage';
import {bobcatRockScene} from './rockland-scenes';
import {rabbitBoundScene} from './rabbit-scenes';
import {foxDistractScene} from './forager-scenes';
import {thicketScene} from './thicket-scenes';
import {playtestApexScene} from './playtest-scenes';
import {playerFalconScene} from './player-falcon-scenes';
import type {GameState,Point,Species,Food} from '../src/game/types';
export interface HelpScene {state:GameState;selection?:'bound'|'vault'|'flight';dx?:number;dy?:number}
const fog=(s:GameState)=>{s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();};
const animals=(s:GameState)=>[...s.snakes,...s.prey??[],...s.beetles,...s.competitors??[]];
function finish(state:GameState,rest:Omit<HelpScene,'state'>={}):HelpScene{fog(state);if(state.status!=='playing'||!decodeSave(JSON.stringify(state)))throw Error('Invalid help scene '+state.species);return {state,...rest};}
function swapFood(s:GameState,food:Food,point:Point){const at=s.food.find(p=>p!==food&&key(p)===key(point));if(at)Object.assign(at,{x:food.x,y:food.y});Object.assign(food,point);}
function distant(s:GameState,items:(Point&{id:string})[]){
 const l=levelOf(s),occupied=new Set([s.mouse,...s.food,...animals(s)].map(key));
 const cells=reachableFoodCells(l).filter(p=>squareDistance(p,s.mouse)>4&&!occupied.has(key(p)));
 if(cells.length<items.length)throw Error('No remote illustration sites');items.forEach((p,i)=>Object.assign(p,cells[i]));
}
function mouseScene():HelpScene{
 for(let seed=1;seed<80;seed++){
  const initial=newGame('mouse',{version:18,difficulty:5,seeds:[seed,seed+101,seed+202]}),l=levelOf(initial);
  for(let y=1;y<l.height-1;y++)for(let x=1;x<l.width-1;x++)for(const [dx,dy] of [[1,1],[-1,1],[1,-1],[-1,-1]]){
   const from={x,y},to={x:x+dx,y:y+dy};
   if(tileAt(l,from)!=='grass'||!['ground','grass'].includes(tileAt(l,to)??'')||tileAt(l,{x:x+dx,y})!=='rock'||tileAt(l,{x,y:y+dy})!=='rock'||animals(initial).some(p=>squareDistance(p,from)<=4)||initial.food.some(p=>key(p)===key(from)))continue;
   const s=structuredClone(initial);s.mouse=from;swapFood(s,s.food.find(p=>p.kind==='berry')!,to);fog(s);
   if(!canMove(s,dx,dy))continue;const next=act(s,{type:'hide'}).state;
   if(next.hidden&&canMove(next,dx,dy)&&decodeSave(JSON.stringify(next)))return finish(next);
  }
 }throw Error('No hidden Mouse squeeze illustration');
}
function treeScene(species:'squirrel'|'raccoon'):HelpScene{
 for(let seed=1;seed<60;seed++){
  const base=newGame(species,{version:18,difficulty:2,seeds:[seed,seed+101,seed+202]}),l=levelOf(base),kind=species==='squirrel'?'fox':'wolf';
  const hunter=base.snakes.find(p=>l.snakes.find(a=>a.id===p.id)?.kind===kind);if(!hunter)continue;
  for(let y=2;y<l.height-3;y++)for(let x=2;x<l.width-2;x++){
   const tree={x,y},below={x,y:y+1};if(tileAt(l,tree)!=='tree'||!['ground','grass'].includes(tileAt(l,below)??'')||animals(base).some(p=>p.id!==hunter.id&&squareDistance(p,tree)<3)||base.food.some(p=>key(p)===key(tree)))continue;
   const s=structuredClone(base);s.mouse=tree;Object.assign(s.snakes.find(p=>p.id===hunter.id)!,below,{lastSeen:{...tree},alert:true,searchTurns:4});fog(s);
   if(!decodeSave(JSON.stringify(s)))continue;const next=act(s,{type:'climb'}).state;
   if(next.status==='playing'&&next.climbed&&key(next.snakes.find(p=>p.id===hunter.id)!)===key(below))return finish(next);
  }
 }throw Error('No '+species+' tree refuge illustration');
}
function hedgehogScene():HelpScene{
 for(let seed=1;seed<60;seed++){
  const base=newGame('hedgehog',{version:18,difficulty:2,seeds:[seed,seed+101,seed+202]}),l=levelOf(base),wolf=base.snakes.find(p=>l.snakes.find(a=>a.id===p.id)?.kind==='wolf');if(!wolf)continue;
  for(let y=2;y<l.height-2;y++)for(let x=2;x<l.width-3;x++){
   const from={x,y},at={x:x+1,y};if(![from,at].every(p=>passable(l,p)&&tileAt(l,p)!=='exit')||animals(base).some(p=>p.id!==wolf.id&&squareDistance(p,from)<4)||base.food.some(p=>key(p)===key(from)))continue;
   const s=structuredClone(base);s.mouse=from;s.turn=1;Object.assign(s.snakes.find(p=>p.id===wolf.id)!,at,{lastSeen:{...from},searchTurns:4,alert:true});fog(s);
   if(!decodeSave(JSON.stringify(s)))continue;const next=act(s,{type:'curl'}).state,p=planSnakes(next).find(p=>p.id===wolf.id)!;
   if(next.status==='playing'&&p.to&&squareDistance(p.to,next.mouse)>squareDistance(p.from,next.mouse))return finish(next);
  }
 }throw Error('No curled Hedgehog/Wolf illustration');
}
function owlScene():HelpScene{
 for(let seed=1;seed<80;seed++){
  const base=newGame('owl',{version:18,difficulty:2,seeds:[seed,seed+101,seed+202]}),l=levelOf(base),mouse=base.prey!.find(p=>p.kind==='mouse')!,falcon=base.snakes[0];
  for(let y=2;y<l.height-2;y++)for(let x=2;x<l.width-2;x++)for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
   const from={x,y},over={x:x+dx,y:y+dy},to={x:x+2*dx,y:y+2*dy};
   if(tileAt(l,from)!=='tree'||tileAt(l,over)!=='rock'||!['ground','grass'].includes(tileAt(l,to)??'')||animals(base).some(p=>p.id!==mouse.id&&p.id!==falcon.id&&[from,to].some(q=>key(q)===key(p))))continue;
   const nearby=reachableFoodCells(l).find(p=>squareDistance(p,from)<=3&&squareDistance(p,from)>=2&&[from,over,to].every(q=>key(q)!==key(p))&&!animals(base).some(a=>a.id!==falcon.id&&key(a)===key(p)));if(!nearby)continue;
   const s=structuredClone(base);s.mouse=from;Object.assign(s.prey!.find(p=>p.id===mouse.id)!,to);Object.assign(s.snakes[0],nearby);fog(s);
   if(swoopPath(s,dx*2,dy*2)&&!preySeesPlayer(s,s.prey!.find(p=>p.id===mouse.id)!)&&decodeSave(JSON.stringify(s))&&act(s,{type:'swoop',dx:dx*2,dy:dy*2}).state.status==='playing')return finish(s);
  }
 }throw Error('No Owl tree/rock Swoop illustration');
}
function snakeScene():HelpScene{
 for(let seed=1;seed<40;seed++){
  const base=newGame('snake',{version:18,difficulty:1,seeds:[seed,seed+101,seed+202]}),l=levelOf(base),mouse=base.prey!.find(p=>p.kind==='mouse')!;
  for(let y=2;y<l.height-2;y++)for(let x=2;x<l.width-3;x++){
   const from={x,y},mid={x:x+1,y},to={x:x+2,y};
   if(tileAt(l,from)!=='grass'||![mid,to].every(p=>passable(l,p)&&tileAt(l,p)!=='exit')||animals(base).some(p=>p.id!==mouse.id&&[from,mid,to].some(q=>key(p)===key(q)))||base.food.some(p=>key(p)===key(from)))continue;
   const s=structuredClone(base);s.mouse=from;s.hidden=true;s.turn=2;s.stillTurns=2;Object.assign(s.prey!.find(p=>p.id===mouse.id)!,to);fog(s);
   if(pouncePath(s,2,0)&&decodeSave(JSON.stringify(s)))return finish(s);
  }
 }throw Error('No hidden Snake Pounce illustration');
}
export function helpScene(species:Species):HelpScene{
 if(species==='mouse')return mouseScene();
 if(species==='squirrel'||species==='raccoon')return treeScene(species);
 if(species==='hedgehog')return hedgehogScene();
 if(species==='owl')return owlScene();
 if(species==='snake')return snakeScene();
 if(species==='rabbit'){
  const legacy=rabbitBoundScene(),{action}=legacy,state=newGame('rabbit',{...legacy.state.trip!,version:18});state.mouse={...legacy.state.mouse};const path=boundPath(state,action.dx,action.dy)!;swapFood(state,state.food.find(p=>p.kind==='clover')!,path.at(-1)!);
  return finish(state,{selection:'bound'});
 }
 if(species==='deer'){
  for(let seed=1;seed<80;seed++){
   const state=newGame('deer',{version:18,difficulty:1,seeds:[seed,seed+101,seed+202]}),l=levelOf(state);
   for(const clover of state.food.filter(p=>p.kind==='clover'))for(const [dx,dy]of [[2,0],[-2,0],[0,2],[0,-2]]){
    const from={x:clover.x-dx,y:clover.y-dy};if(!passable(l,from)||tileAt(l,from)==='exit'||state.food.some(p=>key(p)===key(from)))continue;
    state.mouse=from;if(vaultPath(state,dx,dy))return finish(state,{selection:'vault'});
   }
  }throw Error('No Deer/clover Vault illustration');
 }
 if(species==='bobcat')return finish(act(bobcatRockScene(),{type:'move',dx:1,dy:0}).state);
 if(species==='fox'){
  const {state,id,actor}=foxDistractScene(9,true);return finish(act(state,{type:'distract',id,actor}).state);
 }
 if(species==='moose'||species==='badger'){
  const {state,target}=thicketScene(species,species==='moose'?'predator':'prey');return finish(act(state,{type:species==='moose'?'charge':'daze',...target}).state);
 }
 if(species==='bear'){
  const state=playtestApexScene('bear'),berry=state.food.find(p=>p.kind==='berry')!,mushroom=state.food.find(p=>p.kind==='mushroom')!;
  swapFood(state,berry,{x:state.mouse.x+2,y:state.mouse.y});swapFood(state,mushroom,{x:state.mouse.x+2,y:state.mouse.y+1});
  distant(state,state.food.filter(p=>p!==berry&&p!==mushroom&&squareDistance(p,state.mouse)<=3));return finish(state);
 }
 if(species==='wolf')return finish(playtestApexScene('wolf',72));
 const {state,choice,targets}=playerFalconScene('arc');state.trip!.version=19;distant(state,state.prey!.filter(p=>targets.slice(1).includes(p.id)));
 const flight=flightChoices(state).find(p=>p.dx===choice.dx&&p.dy===choice.dy)!;if(flight.captures.length!==1)throw Error('Invalid Falcon help fan');
 return finish(state,{selection:'flight',dx:choice.dx,dy:choice.dy});
}
