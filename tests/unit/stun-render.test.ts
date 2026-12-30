import { afterEach,expect,it,vi } from 'vitest';
import { drawBoard } from '../../src/render';
import { thicketScene } from '../thicket-scenes';
import { visibleAnimal } from '../../src/game/engine';
afterEach(()=>vi.unstubAllGlobals());
for(const role of ['prey','predator','beetle','competitor']as const)it(role+' draws two pause bars only for visible stun, not fear/recovery/cadence or fog',()=>{
 const {state:s,target}=thicketScene('badger'),at=s.prey!.find(p=>p.id===target.id)!;
 const a=role==='prey'?at:role==='predator'?s.snakes[0]:role==='beetle'?s.beetles[0]:s.competitors![0];
 const site={x:at.x,y:at.y};if(a!==at){at.x=0;at.y=0;}Object.assign(a,site,{stunUntil:s.turn+1,recoverUntil:s.turn+2});
 vi.stubGlobal('window',{devicePixelRatio:1});
 let style='',bars=0,tile=0;
 const ctx=new Proxy({}, {get:(_,k)=>k==='fillStyle'?style:k==='fillRect'?(_x:number,_y:number,w:number,h:number)=>{if(style==='#f5df9f'&&Math.abs(w-tile*.06)<.001&&Math.abs(h-tile*.21)<.001)bars++;}:()=>{},set:(_,k,v)=>{if(k==='fillStyle')style=v;return true;}});
 const canvas={width:320,height:400,getBoundingClientRect:()=>({width:320,height:400}),getContext:()=>ctx} as unknown as HTMLCanvasElement;
 tile=drawBoard(canvas,s).tile;bars=0;drawBoard(canvas,s);
 const actors=[...s.snakes,...s.prey??[],...s.beetles,...s.competitors??[]];
 expect(bars).toBe(2*actors.filter(a=>(a.stunUntil??0)>s.turn&&visibleAnimal(s,a)).length);expect(bars).toBe(2);
 for(const a of actors){delete a.stunUntil;a.fearUntil=s.turn+10;a.recoverUntil=s.turn+2;}
 bars=0;drawBoard(canvas,s);expect(bars).toBe(0);
 a.stunUntil=s.turn+1;a.x=0;a.y=0;
 bars=0;drawBoard(canvas,s);expect(bars).toBe(0);
});
