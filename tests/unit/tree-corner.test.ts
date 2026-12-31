import { expect,it } from 'vitest';
import { createEngine,visibleTiles,key } from '../../src/game/engine';
import { decodeSave } from '../../src/game/storage';
import type { Level,Species,PredatorKind } from '../../src/game/types';
import { treeCornerScene } from '../tree-corner-scenes';
const species:Species[]=['mouse','snake','squirrel','fox','owl','rabbit','raccoon','deer','bobcat','hedgehog','badger','moose','wolf','bear'];
function fixture(animal:Species='mouse'){
 const level:Level={id:'corner',name:'',subtitle:'',intro:'',width:11,height:11,start:{x:5,y:5},exits:[{x:1,y:0}],food:[],beetles:[],snakes:[],prey:[],tiles:Array.from({length:11},()=>Array(11).fill('ground'))};
 const catalog={mouse:[level],snake:[level],[animal]:[level]},engine=createEngine(catalog);return {level,catalog,engine};
}
for(const animal of species)for(const [dx,dy] of [[-1,-1],[-1,1],[1,-1],[1,1]])it(`${animal} sees the adjacent single-tree corner ${dx},${dy} in both orientations`,()=>{
 const {level,catalog,engine}=fixture(animal),state=engine.newGame(animal),near={x:5+dx,y:5+dy},far={x:5+2*dx,y:5+2*dy};
 for(const open of ['ground','grass'] as const)for(const horizontal of [true,false]){
  level.tiles[5][near.x]=horizontal?'tree':open;level.tiles[near.y][5]=horizontal?open:'tree';
  expect(engine.lineOfSight(level,state.mouse,near)).toBe(true);expect(engine.lineOfSight(level,near,state.mouse)).toBe(true);
  expect(engine.visibleTiles(state).has(key(near))).toBe(true);expect(engine.lineOfSight(level,state.mouse,far)).toBe(false);
  if(animal!=='owl')expect(engine.visibleTiles(state).has(key(far))).toBe(false);
  expect(createEngine(catalog,{historicalPlaytest:true}).lineOfSight(level,state.mouse,near)).toBe(false);
  level.tiles[5][near.x]=horizontal?'tree':'rock';level.tiles[near.y][5]=horizontal?'rock':'tree';
  expect(engine.lineOfSight(level,state.mouse,near)).toBe(false);
 }
});
for(const kind of ['snake','raccoon','fox','owl','wolf','badger','bear'] as PredatorKind[])it(kind+' can also see through the immediate single-tree corner',()=>{
 const {level,engine}=fixture();level.tiles[5][6]='tree';level.snakes=[{id:'hunter',kind,start:{x:6,y:6},patrol:[{x:6,y:6}]}];
 const state=engine.newGame('mouse');expect(engine.visibleTiles(state).has('6,6')).toBe(true);expect(engine.snakeSeesMouse(state,state.snakes[0])).toBe(true);
});
for(const version of [13,14,15] as const)for(const open of ['ground','grass'] as const)for(const horizontal of [true,false])it(`v${version} ${open}/${horizontal} old fog migrates only the new adjacent corner`,()=>{
 const {state,legacy,target}=treeCornerScene(version,open,horizontal);
 expect(visibleTiles(state).has(key(target))).toBe(true);expect(legacy.seen).not.toContain(key(target));
 expect(decodeSave(JSON.stringify(legacy))).toEqual(state);expect(decodeSave(JSON.stringify(state))).toEqual(state);
 const broken=structuredClone(legacy);broken.seen=broken.seen.filter(k=>k!==key(state.mouse));expect(decodeSave(JSON.stringify(broken))).toBeNull();
});
