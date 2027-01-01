import {test} from '../tests/browser/fixtures';
import {expect} from '@playwright/test';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
test('rasterize existing berry branding for installed apps',async({page})=>{
 const svg=await readFile('public/berry.svg','utf8');await page.goto('./');await mkdir('public/icons',{recursive:true});
 for(const [name,size,maskable] of [['apple-touch-icon',180,false],['icon-192',192,false],['icon-512',512,false],['icon-maskable-512',512,true]] as const){
  const data=await page.evaluate(async({svg,size,maskable})=>{
   const image=new Image();image.src='data:image/svg+xml;base64,'+btoa(svg);await image.decode();
   const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#152a26';ctx.fillRect(0,0,size,size);
   const inset=maskable?size*.125:0;ctx.drawImage(image,inset,inset,size-inset*2,size-inset*2);return canvas.toDataURL('image/png');
  },{svg,size,maskable});expect(data).toMatch(/^data:image\/png;base64,/);
  await writeFile('public/icons/'+name+'.png',Buffer.from(data.split(',')[1],'base64'),{flag:'wx'});
 }
});
