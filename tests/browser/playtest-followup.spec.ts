import { expect,type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { test } from './fixtures';
import { thicketScene } from '../thicket-scenes';
import { playtestApexScene } from '../playtest-scenes';
import { act,newGame,canCurl } from '../../src/game/engine';
import { SAVE_KEY,decodeSave } from '../../src/game/storage';
import type { GameState } from '../../src/game/types';
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!) as GameState,SAVE_KEY);
async function resume(page:Page,s:GameState){
 expect(decodeSave(JSON.stringify(s))).toEqual(s);
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(s)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();
}
declare global {interface Window {followupPaint:{strokes:string[];marks:string[]}}}
async function paintProbe(page:Page){await page.addInitScript(()=>{
 window.followupPaint={strokes:[],marks:[]};const p=CanvasRenderingContext2D.prototype,reset=p.setTransform,stroke=p.stroke,text=p.fillText;
 p.setTransform=function(...args:unknown[]):void{if(this.canvas.id==='board')window.followupPaint={strokes:[],marks:[]};Reflect.apply(reset,this,args);};
 p.stroke=function(...args:unknown[]):void{if(this.canvas.id==='board')window.followupPaint.strokes.push(String(this.strokeStyle));Reflect.apply(stroke,this,args);};
 p.fillText=function(...args:unknown[]):void{if(this.canvas.id==='board')window.followupPaint.marks.push(String(args[0]));Reflect.apply(text,this,args);};
});}
for(const species of ['badger','moose'] as const)for(const input of ['d','ArrowRight','pointer'] as const)test(`${species} follow-up adjacent ${input} uses the same automatic ability and Pounce highlight`,async({page},info)=>{
 const {state,target}=thicketScene(species);await page.setViewportSize({width:1024,height:768});await paintProbe(page);await resume(page,state);
 await expect.poll(()=>page.evaluate(()=>window.followupPaint.strokes.includes('#dbe799'))).toBe(true);
 const t=page.locator('.distract-target[data-id="'+target.id+'"]');await expect(t).toBeVisible();
 if(input==='pointer'){if(info.project.use.hasTouch)await t.tap();else await t.click();}else await page.keyboard.press(input);
 let expected=act(state,{type:species==='badger'?'daze':'charge',...target}).state;expect(await saved(page)).toEqual(expected);
 if(species==='badger'){await page.keyboard.press('d');expected=act(expected,{type:'move',dx:1,dy:0}).state;expect(expected.tally.hedgehog).toBe(1);expect(await saved(page)).toEqual(expected);}
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);
});
test('follow-up Curl 3/3, Uncurl 5/5 through 0/5, and uncurled-only 0/3 through 3/3 persist at320',async({page},info)=>{
 await page.setViewportSize({width:320,height:568});let s=newGame('hedgehog',{version:15,difficulty:1,seeds:[734111,734222,734333]});await resume(page,s);
 await expect(page.locator('#hide')).toHaveText('Curl 3/3');await page.keyboard.press('c');s=act(s,{type:'curl'}).state;
 for(let n=5;n>=0;n--){await expect(page.locator('#hide')).toHaveText('Uncurl '+n+'/5');expect(await saved(page)).toEqual(s);if(n){await page.getByRole('button',{name:/^Wait/}).click();s=act(s,{type:'wait'}).state;}}
 await page.reload();await page.locator('[data-action="resume"]').click();await expect(page.locator('#hide')).toHaveText('Uncurl 0/5');await page.keyboard.press('c');s=act(s,{type:'unroll'}).state;
 for(let n=0;n<=3;n++){
  await expect(page.locator('#hide')).toHaveText('Curl '+n+'/3');expect(canCurl(s)).toBe(n===3);expect(await saved(page)).toEqual(s);
  if(n<3){await expect(page.locator('#hide')).toBeDisabled();await page.getByRole('button',{name:/^Wait/}).click();s=act(s,{type:'wait'}).state;}
 }
 await expect(page.locator('#hide')).toBeEnabled();expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
 await page.screenshot({path:info.outputPath('curl-recharged-320.png'),fullPage:true});
});
test('follow-up Hungry Wolf has only one-cell moves, neutral focus, no yellow targets, and fleeing chevrons',async({page},info)=>{
 const s=playtestApexScene('wolf');await paintProbe(page);await resume(page,s);
 await expect(page.locator('.pounce-target:visible,.distract-target:visible')).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>window.followupPaint.strokes.includes('#dbe799')||window.followupPaint.strokes.includes('#f5df9f'))).toBe(false);
 await expect.poll(()=>page.evaluate(()=>window.followupPaint.marks.includes('»'))).toBe(true);await expect(page.locator('#observations')).toContainText('fleeing »');
 const button=page.getByRole('button',{name:/^Move southeast/});await page.keyboard.press('Tab');await button.focus();expect(await button.evaluate(e=>getComputedStyle(e).outlineColor)).toBe('rgb(192, 221, 245)');await expect(button).not.toHaveAccessibleName(/then/);
 await page.keyboard.press('c');const n=act(s,{type:'move',dx:1,dy:1}).state;expect(await saved(page)).toEqual(n);expect(n.mouse).toEqual({x:s.mouse.x+1,y:s.mouse.y+1});
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(n);await page.screenshot({path:info.outputPath('wolf-single-step-neutral.png'),fullPage:true});
});
test('follow-up visible hunting uses ! rather than fleeing chevrons',async({page},info)=>{
 const {state}=thicketScene('hedgehog');await paintProbe(page);await resume(page,state);
 await expect.poll(()=>page.evaluate(()=>window.followupPaint.marks.includes('!'))).toBe(true);await expect(page.locator('#observations')).toContainText('hunting !');
 await page.screenshot({path:info.outputPath('hunting-distinct-marker.png'),fullPage:true});
});
