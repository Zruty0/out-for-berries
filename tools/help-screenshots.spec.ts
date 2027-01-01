import {test} from '../tests/browser/fixtures';
import {expect} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';
import {ANIMAL_ROWS} from '../src/game/unlocks';
import {SAVE_KEY} from '../src/game/storage';
import {DATA_PREFIX} from '../src/game/progress-epoch';
import {helpScene} from '../tests/help-scenes';
import {act} from '../src/game/engine';
for(const species of ANIMAL_ROWS.flat())test('capture authored help '+species,async({page},info)=>{
 const scene=helpScene(species);await page.addInitScript(({k,v,p})=>{localStorage.setItem(k,v);localStorage.setItem(p+'falcon-preview:v1','on');},{k:SAVE_KEY,v:JSON.stringify(scene.state),p:DATA_PREFIX});
 await page.goto('./');await page.locator('[data-action="resume"]').click();await expect(page.locator('#board')).toBeVisible();
 if(scene.selection==='bound'||scene.selection==='vault')await page.locator('[data-action="'+scene.selection+'-toggle"]').click();
 if(scene.selection==='flight')await page.locator('[data-action="fly-target"][data-dx="'+scene.dx+'"][data-dy="'+scene.dy+'"]').click();
 expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(scene.state);
 // Capture the real map and its actual controls/gauge in one frame, not a composed diagram.
 const board=(await page.locator('.board-wrap').boundingBox())!,controls=(await page.locator('.controls').boundingBox())!;
 const clip={x:Math.floor(board.x),y:Math.floor(board.y),width:Math.ceil(board.width),height:Math.ceil(controls.y+controls.height-board.y)};
 const png=await page.screenshot({path:info.outputPath(species+'.png'),clip});
 const webp=await page.evaluate(async data=>{
  const image=new Image();image.src=data;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
  canvas.getContext('2d')!.drawImage(image,0,0);return canvas.toDataURL('image/webp',.94);
 },'data:image/png;base64,'+png.toString('base64'));
 expect(webp.startsWith('data:image/webp;base64,')).toBe(true);
 await mkdir('public/help',{recursive:true});await writeFile('public/help/'+species+'.webp',Buffer.from(webp.split(',')[1],'base64'),{flag:'wx'});
 await writeFile(info.outputPath(species+'-scene.json'),JSON.stringify({scene,nextWait:act(scene.state,{type:'wait'}).state,clip},null,2));
});
