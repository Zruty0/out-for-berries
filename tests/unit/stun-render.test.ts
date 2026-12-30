import { afterEach,expect,it,vi } from 'vitest';
import { drawBoard } from '../../src/render';
import { thicketScene } from '../thicket-scenes';
import { act,visibleAnimal } from '../../src/game/engine';
afterEach(()=>vi.unstubAllGlobals());
it('draws two pause bars per actually visible stunned actor, not fear/recovery/cadence or fog',()=>{
 const {state,target}=thicketScene('badger'),s=act(state,{type:'daze',...target}).state;
 vi.stubGlobal('window',{devicePixelRatio:1});
 let style='',bars=0,tile=0;
 const ctx=new Proxy({}, {get:(_,k)=>k==='fillStyle'?style:k==='fillRect'?(_x:number,_y:number,w:number,h:number)=>{if(style==='#f5df9f'&&Math.abs(w-tile*.06)<.001&&Math.abs(h-tile*.21)<.001)bars++;}:()=>{},set:(_,k,v)=>{if(k==='fillStyle')style=v;return true;}});
 const canvas={width:320,height:400,getBoundingClientRect:()=>({width:320,height:400}),getContext:()=>ctx} as unknown as HTMLCanvasElement;
 tile=drawBoard(canvas,s).tile;bars=0;drawBoard(canvas,s);
 const actors=[...s.snakes,...s.prey??[],...s.beetles,...s.competitors??[]];
 expect(bars).toBe(2*actors.filter(a=>(a.stunUntil??0)>s.turn&&visibleAnimal(s,a)).length);expect(bars).toBe(2);
 for(const a of actors){delete a.stunUntil;a.fearUntil=s.turn+10;a.recoverUntil=s.turn+2;}
 bars=0;drawBoard(canvas,s);expect(bars).toBe(0);
 const a=s.prey!.find(p=>p.id===target.id)!;a.stunUntil=s.turn+1;a.x=0;a.y=0;
 bars=0;drawBoard(canvas,s);expect(bars).toBe(0);
});
