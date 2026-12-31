import { expect } from '@playwright/test';
import { test } from './fixtures';
import { act, rustles, visibleAnimal } from '../../src/game/engine';
import { SAVE_KEY, decodeSave } from '../../src/game/storage';
import { ambushScene, squeezeScene } from '../mechanics-scenes';
for(const species of ['mouse','owl'] as const)test(`${species} NPC snake rustles only on hiding, disappears later, and is safely discovered after reload`,async({page},info)=>{
  const fixture=ambushScene(species);let expected=fixture.state;
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(expected)});
  await page.goto('./');await page.getByRole('button',{name:'Continue game'}).click();
  if(species==='mouse'){await page.getByRole('button',{name:/^Wait/}).click();expected=act(expected,{type:'wait'}).state;}
  const animal=()=>species==='mouse'?expected.snakes[0]:expected.prey!.find(p=>p.id===fixture.snakeId)!;
  const cue='rustling grass at column '+(animal().x+1)+', row '+(animal().y+1);
  expect(visibleAnimal(expected,animal())).toBe(false);expect(rustles(expected)).toContainEqual({x:animal().x,y:animal().y});
  await expect(page.locator('#observations')).toContainText(cue);
  if(species==='mouse')await expect(page.locator('#observations')).not.toContainText('snake:');
  await page.screenshot({path:info.outputPath('rustle-'+species+'.png'),fullPage:true});
  await page.reload();await page.getByRole('button',{name:'Continue game'}).click();
  await expect(page.locator('#observations')).toContainText(cue);
  await page.getByRole('button',{name:/^Wait/}).click();expected=act(expected,{type:'wait'}).state;
  expect(rustles(expected)).not.toContainEqual({x:animal().x,y:animal().y});await expect(page.locator('#observations')).not.toContainText(cue);
  expect(visibleAnimal(expected,animal())).toBe(false);
  if(species==='mouse')await expect(page.locator('#threat')).not.toContainText('rustle');
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
  await page.reload();await page.getByRole('button',{name:'Continue game'}).click();
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
  const move=page.getByRole('button',{name:'Move '+fixture.direction,exact:true});
  if(info.project.use.hasTouch)await move.tap();else await move.click();
  expected=act(expected,{type:'move',dx:fixture.dx,dy:fixture.dy}).state;
  expect(expected.status).toBe('playing');expect(visibleAnimal(expected,animal())).toBe(true);
  await expect(page.locator('#observations')).toContainText('snake:');
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
  if(species==='mouse'){
    await page.getByRole('button',{name:/^Wait/}).click();expected=act(expected,{type:'wait'}).state;expect(expected.status).toBe('caught');
    expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
  }
});
test('Mouse squeeze is an eligible map arrow, one real move, no bottom action, and reload-safe',async({page},info)=>{
  const {state,dx,dy,direction}=squeezeScene();
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(state)});
  await page.goto('./');await page.getByRole('button',{name:'Continue game'}).click();
  const squeeze=page.getByRole('button',{name:'Squeeze '+direction,exact:true});await expect(squeeze).toBeVisible();
  await expect(page.locator('.controls').getByRole('button',{name:/Squeeze/})).toHaveCount(0);
  await page.locator('[data-action="zoom-in"]').click();await expect(squeeze).toBeVisible();
  await page.screenshot({path:info.outputPath('squeeze-arrow.png'),fullPage:true});
  if(info.project.use.hasTouch)await squeeze.tap();else await squeeze.click();
  let expected=act(state,{type:'move',dx,dy}).state;expect(expected.turn).toBe(state.turn+1);expect(expected.status).toBe('playing');
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
  expect(decodeSave(JSON.stringify(expected))).toEqual(expected);
  await page.reload();await page.getByRole('button',{name:'Continue game'}).click();
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
  const reverse={northwest:'southeast',northeast:'southwest',southwest:'northeast',southeast:'northwest'}[direction];
  await page.getByRole('button',{name:'Squeeze '+reverse,exact:true}).focus();await page.keyboard.press('Enter');
  expected=act(expected,{type:'move',dx:-dx,dy:-dy}).state;
  expect(expected.turn).toBe(state.turn+2);
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
});
