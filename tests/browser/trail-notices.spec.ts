import {expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {test} from './fixtures';
import {act,newGame,visibleTiles} from '../../src/game/engine';
import {SAVE_KEY} from '../../src/game/storage';
import type {GameState} from '../../src/game/types';
import {playtestApexScene} from '../playtest-scenes';
import {playerFalconScene} from '../player-falcon-scenes';
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!) as GameState,SAVE_KEY);
async function resume(page:Page,state:GameState){
 await page.addInitScript(({k,v})=>{if(!localStorage.getItem(k))localStorage.setItem(k,v);},{k:SAVE_KEY,v:JSON.stringify(state)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();await expect(page.locator('#board')).toBeVisible();
}
test('quiet map has top-right help, no commentary or reserved message space; eating still announces food',async({page},info)=>{
 await page.setViewportSize({width:320,height:568});let state=newGame();await resume(page,state);
 await expect(page.locator('.trail-message')).toHaveText('');expect((await page.locator('.trail-message').boundingBox())!.height).toBe(0);
 await expect(page.locator('.masthead [data-action="help"]')).toHaveAccessibleName('Help for Mouse');await expect(page.locator('main [data-action="help"]')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('quiet-map-top-right-help.png'),fullPage:true});
 for(let i=0;i<2;i++){await page.getByRole('button',{name:'Move north',exact:true}).click();state=act(state,{type:'move',dx:0,dy:-1}).state;}
 expect(state.levelScore).toBe(5);expect(await saved(page)).toEqual(state);await expect(page.locator('#message')).toHaveText('Seeds in your satchel. +5');await expect(page.locator('#message')).toBeVisible();
 await page.getByRole('button',{name:'Help for Mouse'}).click();await page.getByRole('button',{name:'Close Mouse help'}).click();expect(await saved(page)).toEqual(state);await expect(page.locator('#message')).toHaveText('Seeds in your satchel. +5');
 await page.screenshot({path:info.outputPath('food-notice.png'),fullPage:true});
 await page.getByRole('button',{name:/^Wait/}).click();state=act(state,{type:'wait'}).state;expect(await saved(page)).toEqual(state);await expect(page.locator('.trail-message')).toHaveText('');expect((await page.locator('.trail-message').boundingBox())!.height).toBe(0);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(state);await expect(page.locator('.trail-message')).toHaveText('');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('rustle and detection remain alerts, without ambient or instructional commentary',async({page},info)=>{
 const state=newGame('snake');state.mouse={x:3,y:17};state.hidden=true;state.turn=3;Object.assign(state.snakes[0],{x:4,y:17});state.seen=[...visibleTiles(state)];await resume(page,state);
 await expect(page.locator('#threat')).toHaveText('⚠ A rustle nearby.');await expect(page.locator('#message')).toBeEmpty();
 await page.getByRole('button',{name:/^Wait/}).click();expect(await saved(page)).toEqual(act(state,{type:'wait'}).state);
 await expect(page.locator('#message')).toHaveText('A raccoon sniffs out your hiding place!');await expect(page.locator('#threat')).toHaveText('⚠ A rustle nearby.');
 await page.screenshot({path:info.outputPath('alerts-only.png'),fullPage:true});
});
test('Bear gathering retains its food notice and hunger alert, not the intro',async({page})=>{
 const state=playtestApexScene('bear');await resume(page,state);await expect(page.locator('#message')).toBeEmpty();await expect(page.locator('#threat')).toHaveText('Hungry · find food before home.');
 await page.getByRole('button',{name:'Move east',exact:true}).click();const next=act(state,{type:'move',dx:1,dy:0}).state;expect(await saved(page)).toEqual(next);expect(next.levelScore).toBeGreaterThan(state.levelScore);
 await expect(page.locator('#message')).toHaveText(/^Gathered dinner within reach\. \+\d+$/);
});
test('Falcon capture is announced; Stop commentary stays silent',async({page})=>{
 const {state,choice}=playerFalconScene('arc');await resume(page,state);await expect(page.locator('.trail-message')).toHaveText('');
 await page.locator('[data-action="fly-target"][data-dx="'+choice.dx+'"][data-dy="'+choice.dy+'"]').click();const next=act(state,{type:'fly',dx:choice.dx,dy:choice.dy}).state;expect(await saved(page)).toEqual(next);
 await expect(page.locator('#message')).toHaveText('Caught dinner on the wing.');await page.getByRole('button',{name:'Stop',exact:true}).click();expect(await saved(page)).toEqual(act(next,{type:'stop'}).state);await expect(page.locator('.trail-message')).toHaveText('');
});
