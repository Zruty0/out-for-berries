import { expect } from '@playwright/test';
import { test } from './fixtures';
import { treeCornerScene } from '../tree-corner-scenes';
import { act,canMove,key,visibleTiles } from '../../src/game/engine';
import { decodeSave,SAVE_KEY } from '../../src/game/storage';
for(const open of ['ground','grass'] as const)for(const horizontal of [true,false])test(`single-tree corner ${open}/${horizontal}: old fog resumes with a visible diagonal move and survives reload`,async({page},info)=>{
 const {state,legacy,target,dx,dy}=treeCornerScene(15,open,horizontal);
 expect(visibleTiles(state).has(key(target))).toBe(true);expect(canMove(state,dx,dy)).toBe(true);expect(decodeSave(JSON.stringify(legacy))).toEqual(state);
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(legacy)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();
 const direction=(dy<0?'north':'south')+(dx<0?'west':'east'),button=page.getByRole('button',{name:new RegExp('^Move '+direction+'(?: |$)')});
 await expect(button).toBeVisible();await expect(button).toHaveAttribute('data-action',direction);
 await page.screenshot({path:info.outputPath('one-tree-'+open+'-'+horizontal+'.png'),fullPage:true});
 if(info.project.use.hasTouch)await button.tap();else await button.click();
 const next=act(state,{type:'move',dx,dy}).state;expect(next.mouse).toEqual(target);
 expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(next);
 await page.reload();await page.locator('[data-action="resume"]').click();
 expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(next);
});
