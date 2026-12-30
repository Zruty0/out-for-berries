import { expect,it } from 'vitest';
import { act,createEngine,key,levelOf,newGame,planSnakes,sightRadius,visibleTiles } from '../../src/game/engine';
import { decodeSave } from '../../src/game/storage';
import { soundForAction } from '../../src/sounds';
import { raccoonClimbScene,refreshClimbFog } from '../raccoon-climb-scenes';
import type { Action,Level,Species } from '../../src/game/types';
function fixture(species:Species='raccoon',encounters=false){
  const level:Level={id:'wildlife-v8-climb',name:'Climb',subtitle:'',intro:'',width:17,height:17,start:{x:7,y:7},exits:[{x:1,y:0}],food:[],beetles:[],prey:[],snakes:[],...(encounters?{competitors:[]}:{}),tiles:Array.from({length:17},(_,y)=>Array.from({length:17},(_,x)=>!x||!y||x===16||y===16?'rock':'ground'))};
  level.tiles[0][1]='exit';level.tiles[7][7]='tree';
  const engine=createEngine({mouse:[level],snake:[level],raccoon:[level],squirrel:[level],fox:[level]});
  const wolf=(x=6,y=7)=>level.snakes.push({id:'w',kind:'wolf',start:{x,y},patrol:[{x:7,y:7},{x:2,y:2}]});
  return {level,engine,wolf,start:()=>engine.newGame(species)};
}
it('Raccoon Climb spends one turn for Tall radius3, through rocks but not trees or their opaque corners',()=>{
  const {level,engine,start}=fixture();level.tiles[7][8]='rock';level.tiles[6][7]='tree';level.tiles[8][7]='rock';
  const s=start();expect(sightRadius(s)).toBe(3);expect(engine.visibleTiles(s).has('9,7')).toBe(false);
  const up=engine.act(s,{type:'climb'});expect(up.accepted).toBe(true);expect(up.state).toMatchObject({turn:1,climbed:true,hidden:false,mouse:s.mouse});
  const view=engine.visibleTiles(up.state);expect(sightRadius(up.state)).toBe(3);
  for(const k of ['9,7','10,7','8,8','7,9'])expect(view.has(k),k).toBe(true);
  for(const k of ['11,7','7,5','8,6'])expect(view.has(k),k).toBe(false);
  const down=engine.act(up.state,{type:'descend'});expect(down).toMatchObject({accepted:true,state:{turn:2,climbed:false}});expect(engine.visibleTiles(down.state).has('9,7')).toBe(false);
  const squirrel=fixture('squirrel');squirrel.level.tiles[7][8]='tree';const high=squirrel.engine.act(squirrel.start(),{type:'climb'}).state;
  expect(sightRadius(high)).toBe(5);expect(squirrel.engine.visibleTiles(high).has('12,7')).toBe(true);
});
it('Climb only at a tree, no perched movement/Grab/pickup, Wait and Descend each advance silently',()=>{
  const {level,engine,start}=fixture();level.food=[{id:'at',kind:'berry',x:7,y:7},{id:'near',kind:'egg',x:8,y:7}];
  const s=start(),up=engine.act(s,{type:'climb'}).state;expect(engine.grabTargets(up)).toEqual([]);expect(up.food).toEqual(s.food);expect(up.levelScore).toBe(0);
  for(const a of [{type:'climb'},{type:'hide'},{type:'move',dx:1,dy:0},{type:'move',dx:0,dy:-1},{type:'pounce',dx:2,dy:0},{type:'swoop',dx:2,dy:0},{type:'bound',dx:2,dy:0},{type:'vault',dx:2,dy:0}]as Action[])expect(engine.act(up,a)).toEqual({state:up,accepted:false});
  expect(engine.canMove(up,1,0)).toBe(false);expect(engine.playerPassable(up,{x:8,y:7})).toBe(false);
  const wait=engine.act(up,{type:'wait'}).state,down=engine.act(wait,{type:'descend'}).state;
  expect(wait).toMatchObject({turn:2,climbed:true,levelScore:0});expect(down).toMatchObject({turn:3,climbed:false,levelScore:0});expect(down.food).toEqual(s.food);
  for(const [before,after,type]of [[s,up,'climb'],[up,wait,'wait'],[wait,down,'descend']]as const)expect(soundForAction(before,after,{type})).toBeNull();
  const step=engine.act(down,{type:'move',dx:1,dy:0}).state;expect(step.tally).toMatchObject({berry:1,egg:1});expect(step.levelScore).toBe(20);expect(soundForAction(down,step,{type:'move',dx:1,dy:0})).toBe('crunch');
  expect(engine.act(step,{type:'climb'}).accepted).toBe(false);expect(engine.act(step,{type:'descend'}).accepted).toBe(false);
});
for(const encounters of [false,true])it('adjacent committed Wolf capture cancels immediately; refuge skips tree patrol waypoint and stops followers (encounters '+encounters+')',()=>{
  const {level,engine,start,wolf}=fixture('raccoon',encounters);wolf();level.snakes.push({id:'follower',kind:'wolf',start:{x:5,y:7},patrol:[{x:5,y:7},{x:2,y:4}]});
  level.tiles[7][6]='tree'; // The follower pursues the leader's old square, not its reserved landing.
  const s=start();for(const w of s.snakes){w.lastSeen={...s.mouse};w.searchTurns=4;}s.snakes[1].lastSeen={x:6,y:7};
  expect(engine.planSnakes(s)[0].to).toEqual(s.mouse);expect(engine.planSnakes(s)[1].to).toEqual({x:6,y:7});
  expect(engine.act(s,{type:'wait'}).state.status).toBe('caught');
  let up=engine.act(s,{type:'climb'}).state;expect(up.status).toBe('playing');expect(up.snakes.map(key)).toEqual(['6,7','5,7']);
  expect(up.snakes.every(w=>w.lastSeen===null&&w.searchTurns===0)).toBe(true);expect(engine.planSnakes(up)[0].target).toEqual({x:2,y:2});
  for(let i=0;i<8;i++){
    up=engine.act(up,{type:'wait'}).state;expect(up.status).toBe('playing');expect(up.climbed).toBe(true);expect(up.snakes.some(w=>key(w)===key(up.mouse))).toBe(false);
    expect(new Set(up.snakes.map(key)).size).toBe(2);expect(up.snakes.every(w=>w.lastSeen===null)).toBe(true);
  }
  expect(up.snakes[0].x+up.snakes[0].y).toBeLessThan(10);
});
it('descent restores vulnerability without retargeting the already committed patrol or granting capture grace',()=>{
  const {level,engine,start,wolf}=fixture();wolf();level.snakes[0].patrol=[{x:6,y:7}];
  const s=start();s.climbed=true;const down=engine.act(s,{type:'descend'}).state;
  expect(down).toMatchObject({status:'playing',climbed:false,turn:1});expect(down.snakes[0]).toMatchObject({x:6,y:7,lastSeen:s.mouse});
  expect(engine.planSnakes(down)[0].to).toEqual(s.mouse);expect(engine.act(down,{type:'wait'}).state.status).toBe('caught');
  const saved=structuredClone(down);expect(engine.act(saved,{type:'wait'}).state).toEqual(engine.act(down,{type:'wait'}).state);
});
it('v11 protected player is not quarry: Wolves still hunt competitors and resolve committed meals when the player climbs',()=>{
  const {level,engine,start,wolf}=fixture('raccoon',true);wolf();level.competitors=[{id:'r',kind:'fox',x:6,y:9}];
  const s=start();s.climbed=true;const plan=engine.planSnakes(s)[0];expect(plan.quarry).toEqual({id:'r',actor:'competitor'});expect(plan.seesMouse).toBe(false);expect(plan.target).toEqual({x:6,y:9});
  level.competitors[0].y=6;const ground=start();ground.snakes[0].quarry={id:'r',actor:'competitor'};ground.snakes[0].lastSeen={x:6,y:6};
  expect(engine.planSnakes(ground)[0].to).toEqual({x:6,y:6});const up=engine.act(ground,{type:'climb'}).state;
  expect(up).toMatchObject({status:'playing',climbed:true,removedCompetitors:['r'],levelScore:0});expect(up.competitors).toEqual([]);expect(up.foodReturns).toBeUndefined();
});
it('NPC Raccoons do not acquire Climb or tree immunity',()=>{
  const {level,engine,start,wolf}=fixture('raccoon',true);wolf();level.competitors=[{id:'r',kind:'raccoon',x:6,y:6}];level.tiles[6][6]='tree';
  const s=start();s.climbed=true;s.snakes[0].quarry={id:'r',actor:'competitor'};s.snakes[0].lastSeen={x:6,y:6};
  expect(engine.planCompetitors(s)[0].climbed).toBeUndefined();expect(engine.planSnakes(s)[0].quarry?.id).toBe('r');
  expect(engine.act(s,{type:'wait'}).state.removedCompetitors).toEqual(['r']);
});
for(const version of [9,10,11]as const)it('v'+version+' legacy grounded and climbed saves round-trip, reject corruption, and retry resets without changing the trip',()=>{
  const s=raccoonClimbScene(version);expect(s.climbed).toBeUndefined();expect(decodeSave(JSON.stringify(s))).toEqual(s);
  const maps=JSON.stringify(levelOf(s)),up=act(s,{type:'climb'}).state;expect(decodeSave(JSON.stringify(up))).toEqual(up);
  expect(planSnakes(decodeSave(JSON.stringify(up))!)).toEqual(planSnakes(up));expect(JSON.stringify(levelOf(up))).toBe(maps);
  expect(act(decodeSave(JSON.stringify(up))!,{type:'wait'})).toEqual(act(up,{type:'wait'}));
  for(const climbed of ['true',1,null])expect(decodeSave(JSON.stringify({...up,climbed}))).toBeNull();
  const notTree=structuredClone(up),level=levelOf(up);
  const ground=level.tiles.flatMap((row,y)=>row.flatMap((t,x)=>t==='ground'&&![...up.snakes,...up.prey??[],...up.beetles,...up.competitors??[]].some(p=>p.x===x&&p.y===y)?[{x,y}]:[]))[0];
  notTree.mouse=ground;refreshClimbFog(notTree);expect(decodeSave(JSON.stringify({...notTree,climbed:false}))).not.toBeNull();expect(decodeSave(JSON.stringify(notTree))).toBeNull();
  const badStatus={...up,status:'caught'};expect(decodeSave(JSON.stringify(badStatus))).toBeNull();
  const caught=act(s,{type:'wait'}).state;expect(caught.status).toBe('caught');const retry=act(caught,{type:'retry'}).state;
  expect(retry.climbed).toBeFalsy();expect(retry.turn).toBe(0);expect(retry.trip).toEqual(s.trip);expect(retry.food).toEqual(newGame('raccoon',s.trip).food);expect(decodeSave(JSON.stringify(retry))).toEqual(retry);
  const down=act(up,{type:'descend'}).state;expect(down.climbed).toBe(false);expect(decodeSave(JSON.stringify(down))).toEqual(down);
  expect(visibleTiles(up).size).toBeLessThanOrEqual(49);
});
