import {HELP_CONTENT,helpFoods,FALCON_ENERGY_RULE,FALCON_LEGACY_SHOT} from './help-content';
import {drawSprite,spritesReady} from './sprites';
import type {Sprite} from './sprite-art';
import type {Level,Species} from './game/types';

const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const emphasis=(s:string)=>escape(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
const art=(sprite:Sprite)=>'<canvas class="help-art" width="160" height="160" data-help-sprite="'+sprite+'" aria-hidden="true"></canvas>';
export const helpButton=(species:Species)=>'<button class="animal-help-trigger" data-action="help" aria-label="Help for '+HELP_CONTENT[species].name+'" title="'+HELP_CONTENT[species].name+' help">?</button>';
/** Outside app's rerendered shell: preparing a preview or cross-tab notices cannot dismiss help. */
export function openAnimalHelp(species:Species,level:Level|undefined,onClose:()=>void,opener:HTMLElement|null=document.activeElement as HTMLElement|null,energyEnabled=true):void{
 if(document.querySelector('dialog[open]'))return;
 const content=HELP_CONTENT[species],dialog=document.createElement('dialog'),legacy=species==='falcon'&&!energyEnabled;
 const rules=legacy?content.rules.filter(r=>r!==FALCON_ENERGY_RULE):content.rules,shot=legacy?FALCON_LEGACY_SHOT:content.shot;
 dialog.id='animal-help';dialog.setAttribute('aria-labelledby','animal-help-title');
 dialog.innerHTML='<header class="help-heading"><button class="quiet" type="button" aria-label="Close '+content.name+' help">Back</button><h2 id="animal-help-title">'+content.name+'</h2></header>'+
  '<div class="help-body"><canvas class="help-portrait" width="400" height="300" data-help-sprite="'+species+'" role="img" aria-label="'+content.name+'"></canvas>'+
  '<p class="help-fact">'+escape(content.fact)+'</p>'+
  '<section aria-labelledby="help-food-title"><h3 id="help-food-title">Food · points</h3><ul class="help-foods help-cards">'+helpFoods(species,level).map(f=>
   '<li data-food="'+f.kind+'" data-points="'+f.points+'">'+art(f.sprite)+'<span>'+escape(f.label)+'</span><strong>'+f.points+'</strong></li>').join('')+'</ul></section>'+
  '<section aria-labelledby="help-predator-title"><h3 id="help-predator-title">Predators</h3>'+(content.predators.length?'<ul class="help-predators help-cards">'+content.predators.map(p=>'<li>'+art(p.sprite)+'<span>'+escape(p.label)+'</span></li>').join('')+'</ul>':'<p class="help-none">None.</p>')+'</section>'+
  '<section aria-labelledby="help-rule-title"><h3 id="help-rule-title">Special rules</h3><ul class="help-rules">'+rules.map(rule=>'<li>'+emphasis(rule)+'</li>').join('')+'</ul>'+
  '<img class="help-shot" src="'+import.meta.env.BASE_URL+'help/'+species+(legacy?'-legacy':'')+'.webp" alt="'+escape(shot)+'" loading="lazy" decoding="async" width="780"></section></div>';
 dialog.querySelector('button')!.addEventListener('click',()=>dialog.close());
 // Back is the only interactive control; keep Tab/Shift+Tab inside, not in browser chrome.
 dialog.addEventListener('keydown',event=>{if(event.key==='Tab'){event.preventDefault();dialog.querySelector('button')!.focus({preventScroll:true});}});
 dialog.addEventListener('close',()=>{
  dialog.remove();document.body.classList.remove('help-open');onClose();
  const target=opener?.isConnected?opener:document.querySelector<HTMLElement>('[data-action="help"]');target?.focus({preventScroll:true});
 },{once:true});
 document.body.append(dialog);document.body.classList.add('help-open');dialog.showModal();
 void spritesReady.then(()=>{
  if(!dialog.isConnected)return;
  for(const canvas of dialog.querySelectorAll<HTMLCanvasElement>('canvas[data-help-sprite]')){
   const ctx=canvas.getContext('2d')!;ctx.clearRect(0,0,canvas.width,canvas.height);
   drawSprite(canvas.dataset.helpSprite as Sprite,ctx,canvas.width/2,canvas.height/2,Math.min(canvas.width,canvas.height)*.88);
  }
 });
}
