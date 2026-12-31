import { expect,it } from 'vitest';
import { createEngine,newGame,visibleTiles,levelOf,key } from '../../src/game/engine';
import { decodeSave } from '../../src/game/storage';
import { treeCornerPeek } from '../../src/game/geometry';
import type { Level,Species } from '../../src/game/types';
const species:Species[]=['mouse','snake','squirrel','fox','owl','rabbit','raccoon','deer','bobcat','hedgehog','badger','moose','wolf','bear'];
function fixture(s:Species){
 const level:Level={id:'vision',name:'',subtitle:'',intro:'',width:11,height:11,start:{x:5,y:5},exits:[{x:1,y:0}],food:[],beetles:[],snakes:[],prey:[],tiles:Array.from({length:11},()=>Array(11).fill('ground'))};
 const e=createEngine({mouse:[level],snake:[level],[s]:[level]});return {level,e,s:e.newGame(s)};
}
for(const animal of species)for(const [dx,dy] of [[-1,-1],[-1,1],[1,-1],[1,1]])it(animal+' immediate tree-corner sight '+dx+','+dy,()=>{
 const {level,e,s}=fixture(animal),p={x:5+dx,y:5+dy},far={x:5+2*dx,y:5+2*dy};
 level.tiles[5][p.x]='tree';level.tiles[p.y][5]='tree';
 expect(e.lineOfSight(level,s.mouse,p)).toBe(true);expect(e.visibleTiles(s).has(key(p))).toBe(true);
 expect(e.lineOfSight(level,s.mouse,far)).toBe(false);if(animal!=='owl')expect(e.visibleTiles(s).has(key(far))).toBe(false);
 level.tiles[p.y][5]='rock';expect(e.lineOfSight(level,s.mouse,p)).toBe(false);
 level.tiles[5][p.x]='rock';expect(e.lineOfSight(level,s.mouse,p)).toBe(false);
});
it('Wolf path holds the pre-action visible set, never crosses remembered shadows or reveals its second step mid-action',()=>{
 const {level,e,s}=fixture('wolf');s.hunger!.reserve=99;level.tiles[5][6]='tree';
 s.seen=['7,5'];expect(e.wolfPath(s,1,0)).toEqual([{x:6,y:5}]);
 const next=e.act(s,{type:'move',dx:1,dy:0});expect(next.accepted).toBe(true);expect(next.state.mouse).toEqual({x:6,y:5});
 expect(e.wolfPath(next.state,1,0)).toEqual([{x:7,y:5}]);
 level.tiles[4][5]='tree';expect(e.wolfPath(s,1,-1)).toEqual([{x:6,y:4}]);
 level.tiles[4][5]='rock';expect(e.wolfPath(s,1,-1)).toBeNull();
});
it('only newly exposed immediate tree corners migrate old fog; arbitrary missing visible cells still fail closed',()=>{
 let found=false;
 for(const animal of species){const s=newGame(animal,{version:13,difficulty:1,seeds:[835111,835222,835333]}),l=levelOf(s);
 const occupied=new Set([...s.food,...s.prey??[],...s.beetles,...s.snakes,...s.competitors??[]].map(key));
 const site=l.tiles.flatMap((row,y)=>row.map((t,x)=>({t,x,y}))).find(p=>p.t!=='rock'&&p.t!=='exit'&&!occupied.has(key(p))&&[-1,1].some(dx=>[-1,1].some(dy=>treeCornerPeek(l,p,{x:p.x+dx,y:p.y+dy},false))));
 if(!site)continue;s.mouse={x:site.x,y:site.y};s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();
 const peeks=[...visibleTiles(s)].filter(k=>{const [x,y]=k.split(',').map(Number);return treeCornerPeek(l,s.mouse,{x,y},false);});
 if(!peeks.length)continue;found=true;const old=structuredClone(s);old.seen=old.seen.filter(k=>!peeks.includes(k));expect(decodeSave(JSON.stringify(old))).toEqual(s);
 old.seen=old.seen.filter(k=>k!==key(old.mouse));expect(decodeSave(JSON.stringify(old))).toBeNull();
 const modern=newGame(animal,{version:14,difficulty:1,seeds:[835111,835222,835333]});modern.mouse={...s.mouse};modern.seen=[...new Set([...modern.seen,...visibleTiles(modern)])].sort();
 expect(decodeSave(JSON.stringify(modern))).toEqual(modern);modern.seen=modern.seen.filter(k=>!peeks.includes(k));expect(decodeSave(JSON.stringify(modern))).toBeNull();
 }expect(found).toBe(true);
});
