import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generateWoodlandTrip } from '../../src/game/woodland-generator';
import { generateCurrentWoodlandTrip, predatorCount } from '../../src/game/woodland-population';
import { act, canHide, levelOf, newGame, visibleTiles, createEngine } from '../../src/game/engine';
import { decodeSave } from '../../src/game/storage';
import type { Level } from '../../src/game/types';

const seeds = [734111,734222,734333];
const frozen = [
  ['mouse',1,'77d3bb902789c70d557dd023307f5263f4ef8483ebc06b9fa97ac268104199b9'],
  ['mouse',4,'14e4b504b17f408f10980ca3918e33cb1f4114c7d008c0a9c0402fd2fa5ebd15'],
  ['snake',1,'cae3b087b57fe379db4fa389a89d49a57570e6bfae9e3e3f3b6b79cdeb6a82a3'],
  ['snake',4,'919d23bd4105300abe19ba5de02c2417a47df1863e7b43379aef237537b67972'],
  ['squirrel',1,'2a8775b3f8914b2a1f73ba268dad6f0b5ee6ada0b6ef563ca7f406cb97475361'],
  ['squirrel',4,'3c4f9530c191b02f37b9bf9c145d6dc86ae6ea14038c92892ff68372ee4aff1e'],
  ['fox',1,'0711eb09806532586223b882b2bf1cc00fc386ea2f3aaf1f88096f966173d1bd'],
  ['fox',4,'ea80eab3783ba03d2c168da296c76436133126fd0e65a19f47df7bde2f65a525'],
  ['owl',1,'d86a715c326d9e7a3dfe1b08b4ce5435712674e852ef7caea961d85bfd71c5f3'],
  ['owl',4,'7d6f968509e30b38c63629033daeb10fa0906519e68721b915ac0bb93180b3e2'],
] as const;
describe('corrected woodland population without changing saved maps',()=>{
  for (const [species,start,hash] of frozen) it(`${species} v3 level ${start} remains byte-for-byte frozen`,()=>{
    expect(createHash('sha256').update(JSON.stringify(generateWoodlandTrip(species,start,seeds))).digest('hex')).toBe(hash);
    const state = newGame(species,{version:3,difficulty:start,seeds});
    expect(decodeSave(JSON.stringify(state))).toEqual(state);
  });
  for (const species of ['mouse','snake','squirrel','fox','owl'] as const) it(`${species} uses total per-map counts, including growth boundaries`,()=>{
    const counts = species==='mouse'||species==='squirrel' ? [1,1,1,2,2,2,3,3] : [0,1,1,1,2,2,2,3];
    for (let d=1;d<=8;d++)expect(predatorCount(species,d)).toBe(counts[d-1]);
    for (const start of [1,3,4,6,98]) {
      const before=generateWoodlandTrip(species,start,seeds), after=generateCurrentWoodlandTrip(species,start,seeds);
      after.forEach((map,i)=>{
        const expected=predatorCount(species,start+i);
        expect(map.level.snakes).toHaveLength(expected);expect(map.profile.predators).toBe(expected);
        expect(map.level.tiles).toEqual(before[i].level.tiles);expect(map.level.food).toEqual(before[i].level.food);
        expect(map.level.prey).toEqual(before[i].level.prey);expect(map.level.treeKinds).toEqual(before[i].level.treeKinds);
        expect(map.level.snakes).toEqual(before[i].level.snakes.slice(0,expected));
      });
    }
  },30000);
  it('Squirrel begins with one fox per map; owl joins the total of two at map difficulty 4',()=>{
    expect(generateCurrentWoodlandTrip('squirrel',1,seeds).map(m=>m.level.snakes.map(p=>p.kind))).toEqual([['fox'],['fox'],['fox']]);
    expect(generateCurrentWoodlandTrip('squirrel',4,seeds)[0].level.snakes.map(p=>p.kind)).toEqual(['fox','owl']);
    expect(newGame('squirrel',{version:3,difficulty:1,seeds}).snakes).toHaveLength(2);
    expect(newGame('squirrel',{version:4,difficulty:1,seeds}).snakes).toHaveLength(1);
  });
});
function grassFox(version:3|4) {
  const state=newGame('fox',{version,difficulty:1,seeds});const level=levelOf(state);
  const occupied=[...state.snakes,...state.prey!];
  for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++)if(level.tiles[y][x]==='grass'&&!occupied.some(p=>p.x===x&&p.y===y)){
    state.mouse={x,y};state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();return state;
  }
  throw Error('Missing grass fixture');
}
describe('Fox Listen replaces Hide',()=>{
  it('rejects hiding without advancing a turn, while Listen remains available',()=>{
    const state=grassFox(4);expect(canHide(state)).toBe(false);
    expect(act(state,{type:'hide'})).toEqual({state,accepted:false});
    const next=act(state,{type:'listen'});expect(next.accepted).toBe(true);expect(next.state.hidden).toBe(false);
    expect(next.state.turn).toBe(state.turn+1);expect(decodeSave(JSON.stringify(next.state))).toEqual(next.state);
  });
  it('restores old hidden Fox saves without losing progress, but rejects hidden new Fox saves',()=>{
    const state=grassFox(3);state.hidden=true;state.message='Still as a leaf.';
    const restored=decodeSave(JSON.stringify(state));
    expect(restored).toEqual({...state,hidden:false,message:'Listen for prey beyond the leaves.'});
    expect(restored!.trip).toEqual(state.trip);expect(restored!.snakes).toEqual(state.snakes);
    const current=grassFox(4);current.hidden=true;expect(decodeSave(JSON.stringify(current))).toBeNull();
  });
});
it('NPC owl vision remains square radius 4 through obstacles, including climbed squirrels',()=>{
  const level:Level={id:'sight',name:'Sight',subtitle:'',intro:'',width:14,height:14,start:{x:9,y:9},exits:[{x:1,y:0}],food:[],beetles:[],
    tiles:Array.from({length:14},(_,y)=>Array.from({length:14},(_,x)=>!x||!y||x===13||y===13?'rock':'ground')),
    snakes:[{id:'owl',kind:'owl',start:{x:5,y:5},patrol:[{x:5,y:5},{x:2,y:2}]}]};
  level.tiles[0][1]='exit';level.tiles[6][6]='rock';level.tiles[7][7]='tree';level.tiles[9][9]='tree';
  const engine=createEngine({mouse:[level],snake:[level],squirrel:[level]});
  const state=engine.newGame('squirrel');state.climbed=true;
  expect(engine.planSnakes(state)[0].seesMouse).toBe(true);
  state.mouse={x:10,y:9};state.climbed=false;expect(engine.planSnakes(state)[0].seesMouse).toBe(false);
});
