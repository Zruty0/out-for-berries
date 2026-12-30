import { expect,it } from 'vitest';
import { createEngine,newGame,act,canCurl } from '../../src/game/engine';
import { curlCharge,curled,playerCurled } from '../../src/game/thicket-effects';
import { decodeSave } from '../../src/game/storage';
import type { Level,Species,PredatorKind } from '../../src/game/types';
function fixture(species:Species){
 const level:Level={id:'wildlife-v8-followup',name:'Test',subtitle:'',intro:'',width:15,height:15,start:{x:7,y:7},exits:[{x:1,y:0}],food:[],prey:[],beetles:[],competitors:[],snakes:[],tiles:Array.from({length:15},(_,y)=>Array.from({length:15},(_,x)=>!x||!y||x===14||y===14?'rock':'ground'))};level.tiles[0][1]='exit';
 const engine=createEngine({mouse:[level],snake:[level],[species]:[level]});
 return {level,engine};
}
it('Curl shows five through zero, never recharges while sustained, then needs three uncurled resolutions',()=>{
 const {engine}=fixture('hedgehog');let s=engine.newGame('hedgehog');expect(curlCharge(s)).toBe(3);
 s=engine.act(s,{type:'curl'}).state;
 for(let remaining=5;remaining>=0;remaining--){
  expect(playerCurled(s)).toBe(true);expect(s.curlUntil!-s.turn).toBe(remaining);expect(curlCharge(s)).toBe(0);expect(canCurl(s)).toBe(false);
  expect(curled(s,s.turn)).toBe(remaining>0);
  expect(engine.act(s,{type:'move',dx:1,dy:0}).accepted).toBe(false);
  if(remaining)s=engine.act(s,{type:'wait'}).state;
 }
 s=engine.act(s,{type:'unroll'}).state;expect(playerCurled(s)).toBe(false);expect(curlCharge(s)).toBe(0);
 for(let n=1;n<=3;n++){s=engine.act(s,{type:'wait'}).state;expect(curlCharge(s)).toBe(n);expect(canCurl(s)).toBe(n===3);}
 s=engine.act(s,{type:'curl'}).state;s=engine.act(s,{type:'unroll'}).state;expect(curlCharge(s)).toBe(0);
 for(let n=1;n<=3;n++){s=engine.act(s,{type:'wait'}).state;expect(curlCharge(s)).toBe(n);}
});
for(const version of [12,13,14] as const)it(`Curl counters and zero endpoint survive real v${version} save/reload; malformed charge is rejected`,()=>{
 let s=newGame('hedgehog',{version,difficulty:1,seeds:[734111,734222,734333]});
 s=act(s,{type:'curl'}).state;
 for(let n=0;n<6;n++){
  expect(decodeSave(JSON.stringify(s))).toEqual(s);
  expect(decodeSave(JSON.stringify({...s,curlCharge:1}))).toBeNull();
  if(n<5)s=act(s,{type:'wait'}).state;
 }
 s=act(s,{type:'unroll'}).state;
 for(let n=0;n<4;n++){
  expect(curlCharge(s)).toBe(n);expect(decodeSave(JSON.stringify(s))).toEqual(s);
  if(n<3)s=act(s,{type:'wait'}).state;
 }
 for(const curlCharge of [-1,4,1.5,'3'])expect(decodeSave(JSON.stringify({...s,curlCharge}))).toBeNull();
});
it('Daze accepts exactly four cardinal adjacent animals, not diagonals or distant visible targets',()=>{
 const {level,engine}=fixture('badger');
 for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0],[1,1],[-1,-1],[2,0],[0,-3]])level.competitors!.push({id:`${dx},${dy}`,kind:'fox',x:7+dx,y:7+dy});
 const s=engine.newGame('badger');expect(engine.dazeTargets(s).map(p=>p.id).sort()).toEqual(['-1,0','0,-1','0,1','1,0']);
 for(const a of s.competitors!)expect(engine.act(s,{type:'daze',id:a.id,actor:'competitor'}).accepted).toBe(Math.abs(a.x-7)+Math.abs(a.y-7)===1);
});
for(const kind of ['snake','raccoon','fox','owl','wolf','bear','falcon'] as PredatorKind[])it(`hidden Snake breaks ${kind} sight at range three even after being observed, but not at two`,()=>{
 const {level,engine}=fixture('snake');level.tiles[7][7]='grass';level.snakes.push({id:'hunter',kind,start:{x:7,y:4},patrol:[{x:7,y:4}]});
 const s=engine.newGame('snake'),a=s.snakes[0];s.hidden=true;a.lastSeen={...s.mouse};a.searchTurns=4;
 expect(engine.snakeSeesMouse(s,a)).toBe(false);a.y=5;expect(engine.snakeSeesMouse(s,a)).toBe(true);
 a.lastSeen=null;expect(engine.snakeSeesMouse(s,a)).toBe(false);a.y=4;s.hidden=false;expect(engine.snakeSeesMouse(s,a)).toBe(true);
});
