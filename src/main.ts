import './style.css';
import './install';
import {helpButton,openAnimalHelp} from './animal-help';
import {trailNotice} from './trail-notices';
import { animalChart,rewardMarkup } from './animal-chart';
import { exitIndicator } from './exit-indicator';
import { DATA_PREFIX,initializeProgress } from './game/progress-epoch';
import { emptyProfile,loadProfile,reconcile,recordVictory,claimReward,unlockedAnimals,availableLevel,PROFILE_KEY } from './game/unlocks';
import { curlCharge, playerCurled } from './game/thicket-effects';
import { GameSounds, soundForAction } from './sounds';
import { onRock } from './game/rock-rules';
import { isFalcon,flightChoices,canStop, canCurl,curled,canDaze,dazeTargets,chargeTargets, planCompetitors, isDeer,isBobcat,vaultPath,vaultTargets, canDistract, distractTargets, isRaccoon, boundTargets, boundPath, isRabbit, canMove, visibleAnimal, rustles, act, canHide, canClimb, canPounce, exitHint, FOOD_KINDS, isSnake, isSquirrel, isFox, isOwl, key, levelOf, levelsFor, nearbyThreat, newGame, planPrey, planSnakes, strikePath, strikeTargets, predatorName, totalScore, visibleTiles } from './game/engine';
import type { PreyPlan, SnakePlan } from './game/engine';
import { loadBest, loadRun, recordBest, SAVE_KEY, saveRun } from './game/storage';
import type { Store } from './game/storage';
import type { Action, AnimalEffects, GameState, Species } from './game/types';
import { spritesReady } from './sprites';
import { drawBoard, drawNest, drawMouse, drawPlayerSnake, drawSquirrel, drawFox, drawOwl, drawRabbit, drawPlayerRaccoon, drawDeer, drawBobcat, drawHedgehog, drawBadger, drawMoose,drawFalcon } from './render';
import { boardPoint, clampZoom, MapGesture, MAX_ZOOM, MIN_ZOOM, tapDirection } from './view';
import type { BoardView } from './view';
import { completionStar, isVictory, formatScore, starGlyphs, starLabel } from './game/awards';
import { FreshTrips } from './fresh-trips';
import { MAX_TRIP_LEVEL, CURRENT_TRIP_VERSION,generatedLevels } from './game/generated';
import { mapNames } from './game/map-names';
import { previewRequest,pinPreview,failFalconPreview } from './game/game-preview';
import {FALCON_ENERGY_VERSION,usesFalconEnergy,falconEnergyCapacity,falconEnergyRemaining,lowFalconEnergy} from './game/falcon-energy';
import { SESSION_KEY,SESSION_LOCK,emptySession,readSession,recoverStart,adoptGame,settleGame,previewEpoch,startNamedGame,currentNames,gameIdentity,endedGame } from './game/game-session';
import type { GameSession } from './game/game-session';

import { hungerGauge, hungerLabel, hungrySpecies } from './game/hunger';
import { wolfPath } from './game/engine';
import { drawWolf, drawBear } from './render';

const ANIMALS = ['mouse','snake','squirrel','fox','owl','rabbit','raccoon','deer','bobcat','hedgehog','badger','moose','wolf','bear','falcon'] as const;
const animalName = (species: Species = 'mouse'): string => species[0].toUpperCase()+species.slice(1);
const animalDraw = { mouse:drawMouse, snake:drawPlayerSnake, squirrel:drawSquirrel, fox:drawFox, owl:drawOwl, rabbit:drawRabbit, raccoon:drawPlayerRaccoon, deer:drawDeer, bobcat:drawBobcat, hedgehog:drawHedgehog, badger:drawBadger, moose:drawMoose, wolf:drawWolf, bear:drawBear, falcon:drawFalcon };
const effectLabel=(a:AnimalEffects,turn:number)=>(a.stunUntil??0)>turn?' (stunned; skips next turn)':curled(a,turn)?' (curled)':(a.fearUntil??0)>turn?' (afraid)':(a.recoverUntil??0)>turn?' (recovering from stun)':'';
const targetAction=(s:GameState)=>s.species==='badger'?'daze':s.species==='moose'?'charge':'distract';
const targetName=(s:GameState)=>s.species==='badger'?'Daze':s.species==='moose'?'Charge':'Distract';
const automaticAbility=(s:GameState)=>s.species==='badger'||s.species==='moose';
const abilityTargets=(s:GameState)=>s.species==='badger'?dazeTargets(s):s.species==='moose'?chargeTargets(s):canDistract(s)?distractTargets(s):[];
const jumpPath=(s:GameState,dx:number,dy:number)=>isDeer(s)?vaultPath(s,dx,dy):boundPath(s,dx,dy);
const jumpTargets=(s:GameState)=>isDeer(s)?vaultTargets(s):boundTargets(s);
const app = document.querySelector<HTMLDivElement>('#app')!;
let rawStorage:Storage|null=null;try{rawStorage=window.localStorage;}catch{/* Session-only play. */}
const boot=initializeProgress(rawStorage),storage:Store=boot.store;
let progress=emptyProfile(),progressError='',progressBusy=0;
try{progress=loadProfile(storage);}catch(error){progressError=String(error);}
let inspectedAnimal:Species|null=null;
const sounds = new GameSounds(import.meta.env.BASE_URL);
function prepareSounds(): void { sounds.unlock(); }
function stopSounds(): void { sounds.stop(); }
let loaded = loadRun(storage);
let session=emptySession();
let state: GameState | null = loaded.state;
let warning = boot.warning||progressError||loaded.warning;
if(state&&!unlockedAnimals(progress).has(state.species??'mouse')){state=null;warning='This trip is not available in the current animal progress.';}
let saveConflict = false;
let selectedSpecies: Species | null = null;
let selectedDifficulty = 1;
let selectedLevels: Partial<Record<Species, number>> = {};
let best = loadBest(storage, state?.species, state?.trip?.difficulty, state?.trip?.version);
let screen: 'title' | 'choose' | 'levels' | 'run' = 'title';
const trails = new FreshTrips(storage, () => new Worker(new URL('./direct.worker.ts', import.meta.url), { type: 'module' }));
interface PreviewContext { snapshot:GameSession;raw:string|null;species:Species;difficulty:number;epoch:number;attempt:number;pinnedSeeds?:number[] }
let preparation:PreviewContext|null=null;
let preview:(PreviewContext&{seeds:number[];names:string[]})|null=null;
let previewError='',starting=false,preparationFailed=false;
const puffStarted=new Map<string,number>();
const gameCopy=(text:string)=>text.replace(/\btrip(s)?\b/gi,(_,plural)=>plural?'games':'game').replace(/\btrail(s)?\b/gi,(_,plural)=>plural?'maps':'map');
async function locked<T>(work:()=>T):Promise<T>{
 const run=():{value?:T;error?:string}=>{try{return {value:work()};}catch(error){return {error:String(error)};}};
 // Firefox flushes localStorage snapshots at task boundaries. Keep the lock through that flush.
 const shared=async()=>{await new Promise(resolve=>setTimeout(resolve,0));const result=run();await new Promise(resolve=>setTimeout(resolve,0));return result;};
 const result=boot.sessionOnly?run():navigator.locks?await navigator.locks.request(SESSION_LOCK,shared):{error:'This browser cannot safely save progress. Use a browser with Web Locks support.'};
 if(result.error)throw Error(result.error);return result.value as T;
}
function nameAt(index:number):string{return state?currentNames(session,state)[index]:'';}
let choiceReturn: 'title' | 'run' = 'title';
let view: BoardView | null = null;
let resize: ResizeObserver | null = null;
const gesture = new MapGesture();
let mapClickPending = false;
let boundSelected = false;
let distractSelected = false;
let flightInspect=false,selectedFlight:{dx:number;dy:number}|null=null;
try{flightInspect=storage.getItem(DATA_PREFIX+'falcon-preview:v1')==='on';}catch{/* Optional view preference. */}
const flightDescription=(p:ReturnType<typeof flightChoices>[number])=>p.path.length+' square'+(p.path.length>1?'s':'')+' via '+p.path.map(q=>'column '+(q.x+1)+', row '+(q.y+1)).join(' then ')+(p.captures.length?'; catches '+p.captures.map(id=>state!.prey!.find(a=>a.id===id)!.kind).join(' and '):'; no capture')+'; '+(p.path.some(q=>state!.prey?.some(a=>p.captures.includes(a.id)&&a.x===q.x&&a.y===q.y))?'path capture; no arc':'otherwise one destination arc capture, direct then left then right');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
let frame: number | null = null;
let lastFrame = 0;
let plans: SnakePlan[] = [];
let preyPlans: PreyPlan[] = [];
let zoom = 1;
try { const saved = storage.getItem(DATA_PREFIX+'zoom:v1'); if (saved !== null) zoom = clampZoom(Number(saved)); } catch { /* View settings are optional. */ }
const $ = <T extends HTMLElement>(selector: string): T => app.querySelector<T>(selector)!;
const escape = (text: string): string => text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));

let runSaveWarning='';
function persist(): void {
  if (!state || saveConflict) return;
  runSaveWarning=saveRun(storage,state)?'':'Saving is unavailable. Keep this tab open to preserve your trip.';
  warning=progressError||runSaveWarning||boot.warning;
  if (endedGame(state)) {if(isVictory(state))best=recordBest(storage,state);void syncProgress(state);}
}
async function syncProgress(victory:GameState|null,claim?:{id:string;child:Species}):Promise<void>{
  progressBusy++;
  try{
    await locked(()=>{
      let next=loadProfile(storage);
      if(victory&&isVictory(victory))next=recordVictory(next,victory);
      next=claim?claimReward(next,claim.id,claim.child):reconcile(next);
      const raw=JSON.stringify(next);if(storage.getItem(PROFILE_KEY)!==raw)storage.setItem(PROFILE_KEY,raw);
      session=victory&&!runSaveWarning?settleGame(storage,victory):readSession(storage);
      progress=next;progressError='';if(!saveConflict)warning=boot.warning||runSaveWarning||loaded.warning;
    });
  }catch(error){progressError='Animal progress was not saved. '+String(error);warning=progressError;}
  finally{progressBusy--;if(screen==='choose'||screen==='levels'||screen==='run'&&state?.status!=='playing')render();}
}
function shell(body: string, playing = false): void {
  const restoreHelpFocus=document.activeElement?.matches('[data-action="help"]');
  const helpSpecies=screen==='levels'?selectedSpecies:playing&&state?state.species??'mouse':null;
  resize?.disconnect(); resize = null; gesture.clear(); view = null;
  if (frame !== null) cancelAnimationFrame(frame); frame = null;
  app.innerHTML = `<div class="app-shell ${playing ? 'is-playing' : ''}">
    <header class="masthead">
      <button class="wordmark" data-action="home" aria-label="Out for Berries home"><span class="brand-berry" aria-hidden="true">●</span> Out for Berries</button>
      ${helpSpecies?helpButton(helpSpecies):''}
    </header>
    <main id="main" class="${playing ? 'play-screen' : 'story-screen'}">${body}</main>
    <div class="storage-warning" role="status" ${warning ? '' : 'hidden'}><span id="storage-warning-text">${escape(gameCopy(warning))}</span><button data-action="reload" ${saveConflict ? '' : 'hidden'}>Reload saved game</button></div>
  </div>`;
  if(restoreHelpFocus)app.querySelector<HTMLButtonElement>('[data-action="help"]')?.focus({preventScroll:true});
}
function drawAnimalPortraits():void{
  for(const canvas of app.querySelectorAll<HTMLCanvasElement>('canvas[data-animal]'))animalDraw[canvas.dataset.animal as Species](canvas.getContext('2d')!,120,108,190);
}
function progressRetry():string{return progressError||runSaveWarning?'<button class="wide" data-action="retry-progress">Retry saving progress</button>':'';}
function renderChoice(): void {
  shell(`<section class="animal-choice"><h1>Choose your animal</h1>
    ${animalChart(progress,inspectedAnimal)}${rewardMarkup(progress)}${progressRetry()}
    <button class="quiet wide" data-action="cancel-choice">Back</button></section>`);
  drawAnimalPortraits();
}
function renderLevels():void{
  if(!selectedSpecies||!unlockedAnimals(progress).has(selectedSpecies)){screen='choose';renderChoice();return;}
  const available=availableLevel(progress,selectedSpecies);
  shell(`<section class="level-choice"><button class="quiet" data-action="animals">Back</button>
    <canvas class="level-animal" width="240" height="240" data-animal="${selectedSpecies}" aria-hidden="true"></canvas>
    <h1>${animalName(selectedSpecies)}</h1><p class="eyebrow">Choose a level</p>
    <div class="difficulty-picker" role="group" aria-label="Levels for ${animalName(selectedSpecies)}">${Array.from({length:Math.min(MAX_TRIP_LEVEL,Math.max(5,available+1))},(_,i)=>i+1).map(d=>{
      const star=progress.wins[selectedSpecies+':'+d]?.star??null,locked=d>available;
      return `<button data-action="difficulty" data-level="${d}" aria-pressed="${preview?.difficulty===d&&preview.species===selectedSpecies||preparation?.difficulty===d&&preparation.species===selectedSpecies}" aria-label="Level ${d}${locked?', locked':star?', '+starLabel(star):''}" ${locked?'disabled':''}>${d}<span class="level-star ${star??'unearned'}" aria-hidden="true">${locked?'🔒':starGlyphs(star)}</span></button>`;
    }).join('')}</div>
    <div class="game-preview" aria-live="polite">${preview?`<ol aria-label="Maps in this game">${preview.names.map(n=>`<li>${escape(n)}</li>`).join('')}</ol>`:preparation?'<p>Preparing new game…</p>':previewError?`<p>${escape(gameCopy(previewError))}</p>`:'<p>Select a level</p>'}</div>
    <button class="primary wide" data-action="start-game" ${!preview||starting||progressBusy||progressError||saveConflict?'disabled':''}>Start</button>${previewError?'<button class="wide" data-action="retry-generation">Try again</button>':''}${progressRetry()}</section>`);
  drawAnimalPortraits();
  const selected=app.querySelector<HTMLElement>('[data-level="'+selectedDifficulty+'"]');if(selected)selected.parentElement!.scrollTop=Math.max(0,selected.offsetTop-selected.parentElement!.clientHeight/2);
}
function renderTitle(): void {
  const titleSpecies = state?.species ?? 'mouse';
  best = loadBest(storage, titleSpecies, state?.trip?.difficulty, state?.trip?.version);
  const resume = !!state,finished=!!state&&endedGame(state);
  const action=(kind:'new'|'resume',label:string,primary:boolean)=>`<button class="${primary?'primary ':''}wide" data-action="${kind}">${label} <span aria-hidden="true">→</span></button>`;
  const newButton=action('new','New game',!resume||finished),resumeButton=resume?action('resume',finished?'View results':'Continue game',!finished):'';
  shell(`<section class="title-card">
    <h1>Out for<br><em>Berries</em></h1>
    <p class="title-subtitle">A game of grocery collection and natural selection</p>
    <canvas class="story-art" id="story-art" role="img" aria-label="${animalName(titleSpecies)} among woodland leaves"></canvas>
    ${resume ? `<p class="saved-animal">Current game: ${animalName(titleSpecies)}${state!.trip ? ' · Level ' + state!.trip.difficulty : ''}</p>` : ''}
    <div class="title-actions">${finished?newButton+resumeButton:resumeButton+newButton}</div>
  </section>`);
  drawNest($('#story-art'), false, titleSpecies);
}
function renderPlaying(): void {
  shell(`<section class="trail-head">
    <div><span class="eyebrow" id="trail-number"></span><h1 id="trail-name"></h1></div>
    <div class="exit-compass"><span aria-hidden="true">Exit</span><strong id="exit-direction" role="img"></strong></div>
  </section>
  <div class="run-stats"><span>${state!.hunger?'Score':'Foraged'} <strong id="score"></strong></span><span id="cover"></span><span>Turn <strong id="turn"></strong></span></div>
  <div class="board-wrap">
    <div class="map-toolbar"><span id="map-hint">Pinch to zoom · red danger arrows</span><div class="zoom-tools" role="group" aria-label="Map zoom">
      <button data-action="zoom-out" aria-label="Zoom out">−</button>
      <button data-action="zoom-fit" aria-label="Fit ${state!.species ?? 'mouse'} sight" title="Fit your full sight range">Fit</button>
      <button data-action="zoom-in" aria-label="Zoom in">+</button>
    </div></div>
    <div class="map-stage">
      <canvas id="board" tabindex="0" role="img" aria-label="Woodland map" aria-describedby="observations"></canvas>
      <div class="map-directions" role="group" aria-label="Map movement">
        <button class="map-step" data-action="north" aria-label="Move north"></button>
        <button class="map-step" data-action="west" aria-label="Move west"></button>
        <button class="map-step" data-action="east" aria-label="Move east"></button>
        <button class="map-step" data-action="south" aria-label="Move south"></button>
        ${(state!.species??'mouse')==='mouse'||state!.species==='wolf' ? ['northwest','northeast','southwest','southeast'].map(name=>`<button hidden class="map-step squeeze-target" data-action="${name}" aria-label="${state!.species==='wolf'?'Move':'Squeeze'} ${name}"></button>`).join('') : ''}
        ${isRabbit(state!)||isDeer(state!) ? [[0,-2,'north'],[2,0,'east'],[0,2,'south'],[-2,0,'west']].map(([dx,dy,name])=>`<button hidden class="map-step ${isDeer(state!)?'vault-target':'bound-target'}" data-action="${isDeer(state!)?'vault-target':'bound-target'}" data-dx="${dx}" data-dy="${dy}" aria-label="${isDeer(state!)?'Vault':'Bound'} ${name}"></button>`).join('') : ''}
        ${isSnake(state!) || isOwl(state!) ? [[0,-2,'north'],[2,0,'east'],[0,2,'south'],[-2,0,'west'],[-1,-1,'northwest'],[1,-1,'northeast'],[-1,1,'southwest'],[1,1,'southeast']].map(([dx,dy,name]) => `<button hidden class="map-step pounce-target" data-action="pounce-target" data-dx="${dx}" data-dy="${dy}" aria-label="${isOwl(state!) ? 'Swoop' : 'Pounce'} ${name}"></button>`).join('') : ''}
      </div>
      <div class="flight-targets" role="group" aria-label="Falcon flight destinations"></div>
      <div class="distract-targets" role="group" aria-label="Distract targets"></div>
    </div>
  </div>
  <p id="observations" class="sr-only"></p>
  <div class="trail-message" role="status" aria-live="polite"><p id="message"></p><span id="threat"></span></div>
  <section class="controls" aria-label="${animalName(state!.species)} controls">
    <div class="abilities">${isFalcon(state!)?'<button id="wait" data-action="stop">Stop</button><button id="hide" data-action="flight-preview">Preview Off</button>':'<button id="hide" data-action="hide">Hide</button><button id="wait" data-action="wait">Wait <small>Let a turn pass</small></button>'}${state!.hunger?'<div id="hunger" class="hunger-gauge" role="meter" aria-label="Hunger" aria-valuemin="0" aria-valuemax="200"><span class="hunger-state" aria-hidden="true"></span><span class="hunger-track" aria-hidden="true"><span class="hunger-fill"></span></span></div>':''}${usesFalconEnergy(state!)?'<div id="energy" class="energy-gauge" role="meter" aria-label="Energy" aria-valuemin="0"><span class="energy-state" aria-hidden="true">Energy</span><span class="energy-track" aria-hidden="true"><span class="energy-fill"></span></span><small class="energy-count" aria-hidden="true"></small></div>':''}${isSnake(state!) ? '<button id="pounce" data-action="pounce" class="pounce-indicator" disabled aria-live="polite">Pounce <small>Wait/Hide 0/2</small></button>' : ''}</div>
  </section>`, true);
  updatePlaying();
  const canvas = $<HTMLCanvasElement>('#board');
  resize = new ResizeObserver(() => { if (state && screen === 'run' && state.status === 'playing') redrawBoard(); });
  resize.observe(canvas);
}
function updatePlaying(): void {
  if (!state) return;
  const level = levelOf(state);
  plans = planSnakes(state); preyPlans = planPrey(state, plans);
  $('#trail-number').textContent = (state.trip ? 'Level ' + state.trip.difficulty + ' · ' : '') + 'Map ' + (state.levelIndex + 1) + ' / ' + levelsFor(state.species, state.trip).length;
  $('#trail-name').textContent = nameAt(state.levelIndex);
  $('#score').textContent = formatScore(totalScore(state));
  $('#turn').textContent = String(state.turn);
  const compass=exitIndicator(exitHint(state));
  $('#exit-direction').textContent=compass.arrow;
  $('#exit-direction').setAttribute('aria-label',compass.label);
  $('#exit-direction').title=compass.label;
  $('#cover').hidden=!!state.hunger;
  if(state.hunger){
    const gauge=$('#hunger'),value=hungerGauge(state),label=hungerLabel(state);
    gauge.setAttribute('aria-valuenow',String(Math.round(value*100)/100));gauge.setAttribute('aria-valuetext',label);gauge.dataset.hunger=label;
    gauge.querySelector('.hunger-state')!.textContent=label;
    $<HTMLElement>('.hunger-fill').style.width=(value/2)+'%';
  }
  if(usesFalconEnergy(state)){
    const gauge=$('#energy'),capacity=falconEnergyCapacity(level),remaining=Math.max(0,falconEnergyRemaining(state,level)),low=lowFalconEnergy(state,level);
    gauge.setAttribute('aria-valuemax',String(capacity));gauge.setAttribute('aria-valuenow',String(remaining));gauge.setAttribute('aria-valuetext',(low?'Low energy: ':'')+remaining+' of '+capacity+' turns remaining');gauge.dataset.low=String(low);
    gauge.querySelector('.energy-state')!.textContent=low?'Energy !':'Energy';gauge.querySelector('.energy-count')!.textContent=remaining+' / '+capacity;
    gauge.querySelector<HTMLElement>('.energy-fill')!.style.width=(100*remaining/capacity)+'%';
  }
  $('#cover').textContent = state.hunger?'':isFalcon(state)?state.flight?.heading?'Flying '+Object.entries(moves).find(([,d])=>d[0]===state!.flight!.heading!.x&&d[1]===state!.flight!.heading!.y)?.[0]+' · '+state.flight.steps:'Stopped':playerCurled(state)?'Curled':onRock(state,level)?'↑ On the rock':state.climbed ? '↑ In the tree' : isOwl(state) && level.tiles[state.mouse.y][state.mouse.x]==='tree' ? '⌁ Sheltered' : state.hidden ? '◌ Hidden' : canHide(state) ? '⌁ In grass' : 'In the open';
  $('#message').textContent = gameCopy(trailNotice(state.message));
  $('#map-hint').textContent = 'Pinch to zoom · red danger arrows';
  if (isSnake(state)) {
    const charged = canPounce(state), ready = strikeTargets(state).length > 0, charge = state.stillTurns ?? 0, button = $<HTMLButtonElement>('#pounce');
    button.disabled = !ready; button.dataset.ready = String(ready);
    const caption=ready?'Ready · 2/2':charged?'No target · 2/2':'Wait/Hide '+charge+'/2';
    button.setAttribute('aria-label','Pounce '+caption);
    button.innerHTML = 'Pounce <small>' + caption + '</small>';
    $('#map-hint').textContent = ready ? 'Pounce ready · gold arrows on food' : charged ? 'No pounce target in reach' : 'Pounce: Wait/Hide ' + charge + '/2';
  }
  const threat = $('#threat');
  threat.textContent = nearbyThreat(state) ? '⚠ A rustle nearby.' : '';
  threat.classList.toggle('danger', nearbyThreat(state));
  const hide = $<HTMLButtonElement>('#hide');
  hide.disabled = !canHide(state);
  hide.setAttribute('aria-pressed', String(state.hidden));
  hide.innerHTML = state.hidden ? 'Stay hidden <small>Keep your cover</small>' : 'Hide <small>In grass only</small>';
  if(isFalcon(state)){
    hide.disabled=false;hide.dataset.action='flight-preview';hide.setAttribute('aria-pressed',String(flightInspect));
    hide.textContent=flightInspect?'Preview On':'Preview Off';
    const wait=$<HTMLButtonElement>('#wait');wait.dataset.action='stop';wait.disabled=!canStop(state);
    wait.innerHTML=canStop(state)?'Stop':'Stop <small>Slow down</small>';
    $('#map-hint').textContent=selectedFlight?'Tap again to fly · elsewhere cancels':flightInspect?'Tap a landing to preview':'Tap a landing to fly';
  }else if(state.species==='hedgehog'){
    const rolling=playerCurled(state);hide.disabled=!rolling&&!canCurl(state);hide.dataset.action=rolling?'unroll':'curl';
    hide.setAttribute('aria-pressed',String(rolling));hide.innerHTML=rolling?'Uncurl <small>'+Math.max(0,(state.curlUntil??0)-state.turn)+'/5</small>':'Curl <small>'+curlCharge(state)+'/3</small>';
    $('#map-hint').textContent=rolling?'Curled · wait or uncurl':'Curl recharges while uncurled';
  }else if(state.species==='badger'||state.species==='moose'){
    hide.disabled=!abilityTargets(state).length;hide.dataset.action='distract-toggle';hide.setAttribute('aria-pressed',String(distractSelected));
    hide.innerHTML=targetName(state)+' <small>'+(state.species==='badger'&&!canDaze(state)?'Recover':abilityTargets(state).length?'Ready':'No target')+'</small>';
    $('#map-hint').textContent=distractSelected?'Choose an animal':state.species==='badger'?'Daze an adjacent animal':'Charge straight, up to two squares';
  }else if(isRabbit(state)||isDeer(state)){
    const name=isDeer(state)?'Vault':'Bound',charge=isDeer(state)?state.vaultRest?state.vaultRest+' turns':'1/1':state.boundRest?'0/1':'1/1';
    hide.dataset.action=isDeer(state)?'vault-toggle':'bound-toggle';hide.disabled=jumpTargets(state).length===0;
    hide.setAttribute('aria-pressed',String(boundSelected));
    hide.setAttribute('aria-label',name+' '+charge+' charge');hide.innerHTML=name+' <small>'+charge+'</small>';
  } else if (isSquirrel(state)||isRaccoon(state)) {
    if(isRaccoon(state))$('#map-hint').textContent=state.climbed?'Tall view · descend to gather':'Grab gathers food beside each step';
    hide.disabled=!state.climbed && !canClimb(state); hide.dataset.action=state.climbed?'descend':'climb';
    hide.setAttribute('aria-pressed',String(!!state.climbed));
    hide.innerHTML=state.climbed?'Descend <small>Back to ground</small>':'Climb <small>At a tree</small>';
  } else if (isFox(state)) {
    const ready=canDistract(state);hide.disabled=!ready||distractTargets(state).length===0;hide.dataset.action='distract-toggle';
    hide.setAttribute('aria-pressed',String(distractSelected));
    hide.innerHTML='Distract <small>'+(ready?'1/1':state.distracted?'Used this turn':'0/1')+'</small>';
    if(distractSelected)$('#map-hint').textContent='Choose an animal · no turn cost';
  } else if(hungrySpecies(state.species)){
    hide.hidden=true;$('#map-hint').textContent=state.species==='bear'?'Gather nearby · come home Sated':hungerLabel(state)==='Hungry'?'Hungry · other animals move less often':'Eight directions · hunt to keep going';
    if(hungerLabel(state)==='Hungry'){threat.textContent=state.species==='bear'?'Hungry · find food before home.':'Hungry · find food soon.';threat.classList.add('danger');}
  } else if(isBobcat(state)){
    hide.hidden=true;$('#map-hint').textContent='Step onto rocks to scramble';
  } else if (isOwl(state)) {
    const ready=strikeTargets(state).length>0; hide.disabled=!ready; hide.dataset.action='swoop'; hide.classList.add('pounce-indicator');hide.dataset.ready=String(ready);
    hide.removeAttribute('aria-pressed');
    hide.innerHTML='Swoop <small>'+(ready?'Ready':'Stay unseen')+'</small>';
    $('#map-hint').textContent=ready?'Swoop ready · gold arrows on prey':'Approach unseen to swoop';
  }
  $('.flight-targets').innerHTML=isFalcon(state)?flightChoices(state).map(p=>`<button class="map-step flight-target" data-action="fly-target" data-dx="${p.dx}" data-dy="${p.dy}" aria-label="${flightInspect?'Preview':'Fly'} ${escape(flightDescription(p))}"></button>`).join(''):'';
  $('.distract-targets').setAttribute('aria-label',targetName(state)+' targets');
  $('.distract-targets').innerHTML=distractSelected||automaticAbility(state)?abilityTargets(state).map(p=>`<button class="map-step distract-target" data-action="distract-target" data-id="${escape(p.id)}" data-actor="${p.actor}" data-x="${p.x}" data-y="${p.y}" aria-label="${targetName(state!)} ${p.name} at column ${p.x+1}, row ${p.y+1}${effectLabel(p,state!.turn)}"></button>`).join(''):'';
  const canvas = $<HTMLCanvasElement>('#board');
  canvas.setAttribute('aria-label', `Woodland map. ${animalName(state.species)} at column ${state.mouse.x + 1}, row ${state.mouse.y + 1}. ${playerCurled(state)?'Curled.':onRock(state,level)?'On a rock; concealed from small prey.':state.climbed ? 'Climbed.' : state.hidden ? 'Hidden.' : ''}`);
  const visible = visibleTiles(state);
  const details = [...state.food.map(f => ({ ...f, label: f.kind })), ...preyPlans.filter(p=>visibleAnimal(state!,state!.prey?.find(a=>a.id===p.id)??p.from,visible)).map(p => ({ ...p.from, label: p.kind === 'beetle' ? 'beetle'+effectLabel(state!.beetles.find(a=>a.id===p.id)??{},state!.turn) : p.kind + effectLabel(state!.prey?.find(a=>a.id===p.id)??{},state!.turn) + (state!.prey?.find(a=>a.id===p.id)?.climbed ? ' (climbed)' : '') + ': ' + (p.observing?'sees you; watching Falcon':p.seesPlayer ? p.fleeing===false?'sees you; patrolling':'sees you; fleeing »' : 'cannot see you') + (p.to ? ', next step column ' + (p.to.x + 1) + ' row ' + (p.to.y + 1) : ', pausing next turn') })), ...state.snakes.filter(s=>visibleAnimal(state!,s,visible)).map(s => {
    const plan = plans.find(p => p.id === s.id)!;
    const sweep = plan.danger?.filter(p=>visible.has(key(p))).map(p=>'column '+(p.x+1)+' row '+(p.y+1)).join(', ');
    const arc=plan.arc?.filter(p=>visible.has(key(p))).map(p=>'column '+(p.x+1)+' row '+(p.y+1)).join(', ');
    return { ...s, label: (arc ? (plan.kind==='bear'?'Grab after the next step, all threatened squares: ':'If no path capture, one destination arc target in direct-left-right order: ')+arc+'. ' : '') + (sweep ? 'Sweep danger: '+sweep+'. ' : '') + predatorName(state!,s) + effectLabel(s,state!.turn) + ': ' + (plan.seesMouse ? 'sees you; hunting !' : 'cannot see you') + (!plan.to ? ', pausing next turn' : plan.to ? ', next step column ' + (plan.to.x + 1) + ' row ' + (plan.to.y + 1) : '') };
  })].filter(p => visible.has(key(p))).map(p => p.label + ' at column ' + (p.x + 1) + ', row ' + (p.y + 1));
  for(const p of planCompetitors(state,plans)){
    const a=state.competitors!.find(a=>a.id===p.id)!;
    if(visibleAnimal(state,a,visible))details.push(a.kind+' competitor'+effectLabel(a,state.turn)+(a.climbed?' (climbed)':'')+' at column '+(a.x+1)+', row '+(a.y+1)+(p.to?', next step column '+(p.to.x+1)+' row '+(p.to.y+1):''));
  }
  for (const row of level.tiles.entries()) for (const [x,t] of row[1].entries()) if (t==='tree'&&visible.has(key({x,y:row[0]}))) details.push('tree at column '+(x+1)+', row '+(row[0]+1));
  for (const p of rustles(state)) details.push('rustling grass at column '+(p.x+1)+', row '+(p.y+1));
  for (const p of state.heard??[]) details.push('heard movement at column '+(p.x+1)+', row '+(p.y+1));
  if(isFalcon(state)){
    if(selectedFlight){const selected=flightChoices(state).find(p=>p.dx===selectedFlight!.dx&&p.dy===selectedFlight!.dy);if(selected)details.push('Selected flight: '+flightDescription(selected));}
    details.push('Flight: arrows or WASD for one square; Q E Z C for diagonals; Shift plus a cardinal key for two squares; Space stops only after one square. You may stop above an unoccupied tree. Owls in trees, climbed Squirrels and concealed Snakes are protected.');
  }
  $('#observations').textContent = 'Visible: ' + (details.join('; ') || 'no food or animals') + '. ' + compass.label + '.';
  redrawBoard();
  syncAnimation();
  const warningEl = $('.storage-warning');
  $('#storage-warning-text').textContent = gameCopy(warning); warningEl.hidden = !warning;
}
function redrawBoard(time = performance.now()): void {
  if (!state || screen !== 'run' || state.status !== 'playing') return;
  view = drawBoard($<HTMLCanvasElement>('#board'), state, { zoom, plans, preyPlans, time, boundSelected, distractSelected, selectedFlight:selectedFlight??undefined, reducedMotion: motion.matches });
  for (const button of app.querySelectorAll<HTMLButtonElement>('.map-step')) {
    if(button.dataset.action==='distract-target'){
      const x=Number(button.dataset.x)-view.cameraX,y=Number(button.dataset.y)-view.cameraY;
      button.hidden=!(distractSelected||automaticAbility(state))||x<0||y<0||x>=view.cols||y>=view.rows;
      button.style.left=(view.left+x*view.tile)+'px';button.style.top=(view.top+y*view.tile)+'px';button.style.width=view.tile+'px';button.style.height=view.tile+'px';continue;
    }
    if(button.dataset.action==='fly-target'){
      const p=flightChoices(state).find(q=>q.dx===Number(button.dataset.dx)&&q.dy===Number(button.dataset.dy));
      const x=(p?.x??-1)-view.cameraX,y=(p?.y??-1)-view.cameraY;button.hidden=!p||x<0||y<0||x>=view.cols||y>=view.rows;
      button.style.left=(view.left+x*view.tile)+'px';button.style.top=(view.top+y*view.tile)+'px';button.style.width=view.tile+'px';button.style.height=view.tile+'px';continue;
    }
    const bounding=button.dataset.action==='bound-target'||button.dataset.action==='vault-target';
    const pouncing = button.dataset.action === 'pounce-target' || bounding;
    const [dx, dy] = pouncing ? [Number(button.dataset.dx), Number(button.dataset.dy)] : moves[button.dataset.action!];
    const route=state.species==='wolf'?wolfPath(state,dx,dy):null;
    const target = route?.at(-1)??{ x: state.mouse.x + dx, y: state.mouse.y + dy };
    if(route)button.setAttribute('aria-label','Move '+button.dataset.action+' via '+route.map(p=>'column '+(p.x+1)+', row '+(p.y+1)).join(' then '));
    const valid = bounding ? !!jumpPath(state,dx,dy) : pouncing ? !!strikePath(state, dx, dy) : !boundSelected && !distractSelected && canMove(state, dx, dy);
    const x = target.x - view.cameraX, y = target.y - view.cameraY;
    button.hidden = !valid || automaticAbility(state)&&abilityTargets(state).some(p=>p.x===target.x&&p.y===target.y) || x < 0 || y < 0 || x >= view.cols || y >= view.rows;
    button.style.left = (view.left + x * view.tile) + 'px'; button.style.top = (view.top + y * view.tile) + 'px';
    button.style.width = view.tile + 'px'; button.style.height = view.tile + 'px';
    button.setAttribute('aria-disabled', String(!valid));
  }
  $<HTMLButtonElement>('[data-action="zoom-out"]').disabled = zoom <= MIN_ZOOM;
  $<HTMLButtonElement>('[data-action="zoom-in"]').disabled = zoom >= MAX_ZOOM;
  $('[data-action="zoom-fit"]').textContent = Math.abs(zoom - 1) < .001 ? 'Fit' : Math.round(zoom * 100) + '%';
}
function animate(time: number): void {
  frame = null;
  if (!shouldAnimate()) return;
  if (time - lastFrame >= 60) { redrawBoard(time); lastFrame = time; }
  frame = requestAnimationFrame(animate);
}
function shouldAnimate(): boolean {
  if (motion.matches || document.hidden || screen !== 'run' || state?.status !== 'playing' || document.querySelector('dialog[open]')) return false;
  const visible = visibleTiles(state);
  return state.snakes.some(p => visibleAnimal(state!,p,visible));
}
function syncAnimation(): void {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = shouldAnimate() ? requestAnimationFrame(animate) : null;
}
function setZoom(next: number): void {
  zoom = clampZoom(next);
  try { storage.setItem(DATA_PREFIX+'zoom:v1', String(zoom)); } catch { /* A view preference must never block play. */ }
  redrawBoard();
}
function renderBetween(): void {
  const s=state!,current=s.completed.length;
  shell(`<section class="chapter-card between-maps">
    <h1>A little closer.</h1>
    <ol class="map-progress" aria-label="Maps in this game">${levelsFor(s.species,s.trip).map((_,i)=>{
      const status=i<current?'complete':i===current?'current':'upcoming',label=status==='complete'?'Complete':status==='current'?'Current':'Upcoming';
      return `<li class="${status}"${status==='current'?' aria-current="step"':''}><span class="map-status-icon" aria-hidden="true">${status==='complete'?'✓':status==='current'?'→':'·'}</span><strong>${escape(nameAt(i))}</strong><span class="map-status">${label}</span></li>`;
    }).join('')}</ol>
    <p class="progress-score">Score so far <strong data-testid="intermediate-score">${formatScore(totalScore(s))}</strong></p>
    <button class="primary wide" data-action="continue">Next map →</button>
  </section>`);
}
function renderCaught(): void {
  const caughtBy=state!.snakes.find(p=>p.x===state!.mouse.x&&p.y===state!.mouse.y);
  shell(`<section class="chapter-card">
    <span class="eyebrow">A close encounter</span><div class="trail-glyph danger" aria-hidden="true">!</div>
    <h1>${state!.deathCause==='exhaustion'?'Out of energy.':state!.deathCause==='starvation'?'Empty.':'Caught in the open.'}</h1>
    <p>${state!.deathCause==='exhaustion'?'Try a shorter route.':(state!.deathCause==='starvation'?'Find food sooner. Retry from your starting reserve.':'The '+predatorName(state!,caughtBy)+' found you.')+'<br>Let’s try that map another way.'}</p>
    <p class="muted">Your completed maps stay safe.</p>
    <button class="primary wide" data-action="retry">Retry map →</button>
    <button class="quiet wide" data-action="new">New game</button>
    <div class="note-card"><strong>A little field wisdom</strong><p>${state!.deathCause==='exhaustion'?'Food and resting do not refill energy.':hungrySpecies(state!.species)?'Food keeps you going. Waiting uses reserve too.':state!.species==='hedgehog'?'Curl protects for six turns including activation. Uncurl to recharge; badgers can unroll you.':state!.species==='badger'?'Daze an animal one square north, south, east or west. An unrolled hedgehog can be caught on your next move.':state!.species==='moose'?'Charge pushes an animal if the square behind is free. It gets a normal action before another stun.':isDeer(state!)?'Vault over a rock, then take three ordinary turns before vaulting again. Trees still block your view.':isBobcat(state!)?'Rocks hide you from small prey and shelter you from wolves. Step down to hunt.':isFox(state!) ? 'Distract a visible animal, then move. Allow one ordinary turn before the next feint.' : isRaccoon(state!) ? 'Gather food beside your steps. Climb a tree to escape wolves and see over rocks.' : isRabbit(state!) ? 'Bound across clear ground. Take a normal turn before bounding again.' : isSquirrel(state!) ? 'Climb to escape foxes and falcons. Owls can still reach you.' : isOwl(state!) ? 'Trees shelter you from the falcon’s entire sweep.' : isSnake(state!) ? 'Hide in grass to break sight from three squares away, even during pursuit. Nearby predators can still find you.' : `Break a ${predatorName(state!)}’s line of sight before hiding. If it saw you enter the grass, it knows where to look.`}</p></div>
  </section>`);
}
function renderWon(): void {
  const s = state!, star = completionStar(s);
  const starName = star ? star.charAt(0).toUpperCase() + star.slice(1) : s.status==='home-hungry'?'No victory':'Game completed';
  const food = Object.fromEntries(FOOD_KINDS.map(kind => [kind, s.completed.reduce((sum, r) => sum + (r.food[kind] ?? 0), 0)]));
  shell(`<section class="homecoming">

    <h1>${isVictory(s)?'Dinner is served':'Still hungry'}</h1>${s.status==='home-hungry'?'<p>No victory this time.</p>':''}
    <canvas id="story-art" class="story-art" role="img" aria-label="A ${s.species ?? 'mouse'} returns to its babies in a cozy nest with dinner"></canvas>
    <div class="completion-award ${star}" role="img" aria-label="${star?starLabel(star):starName}"><span aria-hidden="true">${starGlyphs(star)}</span><strong>${starName}</strong></div>
    <div class="final-score"><strong data-testid="final-score">${formatScore(totalScore(s))}</strong></div>
    <div class="food-receipt">${isFalcon(s)?`<span>${food.mouse} mice</span><span>${food.squirrel} squirrels</span><span>${food.rabbit} rabbits</span><span>${food.snake} snakes</span><span>${food.owl} owls</span>`:s.species==='wolf'?`<span>${food.rabbit} rabbits</span><span>${food.deer} deer</span><span>${food.moose} moose</span>${food.fox?`<span>${food.fox} foxes</span>`:''}${food.bobcat?`<span>${food.bobcat} bobcats</span>`:''}`:s.species==='bear'?`<span>${food.berry} berries</span><span>${food.acorn} acorns</span><span>${food.mushroom} mushrooms</span><span>${food.rabbit} rabbits</span><span>${food.deer} deer</span>${food.squirrel?`<span>${food.squirrel} squirrels</span>`:''}${food.raccoon?`<span>${food.raccoon} raccoons</span>`:''}`:s.species==='hedgehog'?`<span>${food.beetle} beetles</span><span>${food.earthworm} earthworms</span><span>${food.caterpillar} caterpillars</span>`:s.species==='badger'?`<span>${food.earthworm} earthworms</span><span>${food.beetle} beetles</span><span>${food.berry} berries</span><span>${food.mouse} mice</span><span>${food.hedgehog} hedgehogs</span>`:s.species==='moose'?`<span>${food.shoots} shoots</span><span>${food.leaves} leaves</span><span>${food.twigs} budding twigs</span>`:isDeer(s)?`<span>${food.shoots} shoots</span><span>${food.clover} clover</span><span>${food.leaves} leaves</span>`:isBobcat(s)?`<span>${food.mouse} mice</span><span>${food.squirrel} squirrels</span><span>${food.rabbit} rabbits</span>`:isRaccoon(s) ? `<span>${food.berry} berries</span><span>${food.egg} eggs</span><span>${food.beetle} beetles</span><span>${food.mouse} mice</span><span>${food.snake} snakes</span>` : isRabbit(s) ? `<span>${food.shoots} ${food.shoots===1?'shoot':'shoots'}</span><span>${food.clover} clover</span><span>${food.dandelion} ${food.dandelion===1?'dandelion':'dandelions'}</span>` : isSquirrel(s) ? `<span>${food.acorn} acorns</span><span>${food.berry} berries</span><span>${food.mushroom} mushrooms</span>` : isFox(s) ? `<span>${food.mouse} mice</span><span>${food.squirrel} squirrels</span><span>${food.berry} berries</span>${food.rabbit?`<span>${food.rabbit} rabbits</span>`:''}${food.snake?`<span>${food.snake} snakes</span>`:''}${food.lizard?`<span>${food.lizard} lizards</span>`:''}` : isOwl(s) ? `<span>${food.mouse} mice</span><span>${food.squirrel} squirrels</span><span>${food.snake} snakes</span>${food.rabbit?`<span>${food.rabbit} rabbits</span>`:''}${food.lizard?`<span>${food.lizard} lizards</span>`:''}` : isSnake(s) ? `<span>${food.egg} eggs</span><span>${food.mouse} mice</span><span>${food.lizard} lizards</span>` : `<span>${food.berry} berries</span><span>${food.seed} seed piles</span><span>${food.beetle} beetles</span>`}</div>
    <p class="best-score">${animalName(s.species)} best score <strong>${formatScore(best)}${scorePuff(s)}</strong></p>
    ${rewardMarkup(progress,s)}${progressRetry()}
    <button class="primary wide" data-action="new">New game →</button>

  </section>`);
  drawNest($('#story-art'), true, s.species);drawAnimalPortraits();
}
function scorePuff(s:GameState):string{
 const active=session.active;if(!isVictory(s)||!active||active.identity!==gameIdentity(s)||totalScore(s)<=active.bestBefore)return '';
 const id=active.identity+':'+active.epoch;if(!puffStarted.has(id))puffStarted.set(id,performance.now());
 const elapsed=performance.now()-puffStarted.get(id)!;
 return '<span class="sr-only">New best score!</span>'+(elapsed<900?'<span class="score-puff" aria-hidden="true">'+Array.from({length:12},(_,i)=>{const angle=i*Math.PI/6;return '<i style="--px:'+Math.cos(angle)*42+'px;--py:'+Math.sin(angle)*32+'px;animation-delay:-'+elapsed+'ms"></i>';}).join('')+'</span>':'');
}
function render(): void {
  if(screen!=='run'||state?.status!=='playing'){boundSelected=false;distractSelected=false;selectedFlight=null;}
  if (screen === 'choose') renderChoice();
  else if (screen === 'levels') renderLevels();
  else if (screen === 'title' || !state) renderTitle();
  else if (state.status === 'playing') renderPlaying();
  else if (state.status === 'between') renderBetween();
  else if (state.status === 'caught') renderCaught();
  else renderWon();
}
function perform(action: Action): void {
  if (!state || saveConflict || screen !== 'run' || document.querySelector('dialog[open]')) return;
  const previous = state, result = act(state, action);
  if (!result.accepted) return;
  state = result.state;boundSelected=false;distractSelected=false;selectedFlight=null;
  if (document.hidden || state.status === 'caught' || previous.status !== 'playing') stopSounds();
  else sounds.play(soundForAction(previous, state, action));
  persist(); // Schedule sound before synchronous storage and drawing can hold up the input handler.
  if (previous.status === 'playing' && state.status === 'playing') updatePlaying();
  else { render(); focusHeading(); }
}
function focusHeading(): void {
  const heading = app.querySelector<HTMLElement>('h1');
  if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
}
function savedRaw(): string | null | undefined { try { return storage.getItem(SAVE_KEY); } catch { return undefined; } }
function stopPreparation():void{trails.stop();preparation=null;}
function prepareFresh(retry=false):void{
 if(screen!=='levels'||!selectedSpecies||progressBusy||progressError||saveConflict||starting)return;
 stopPreparation();preview=null;previewError='';preparationFailed=false;
 try{
  const snapshot=readSession(storage),raw=savedRaw();if(raw===undefined)throw Error('Saving is unavailable.');
  const p:PreviewContext={snapshot,raw,species:selectedSpecies,difficulty:selectedDifficulty,epoch:previewEpoch(snapshot),attempt:0};preparation=p;renderLevels();
  void locked(()=>{
   if(JSON.stringify(readSession(storage))!==JSON.stringify(p.snapshot)||savedRaw()!==p.raw)throw Error('The preview changed. Select the level again.');
   return previewRequest(storage,p.species,p.difficulty,p.epoch,retry);
  }).then(request=>{
   if(preparation!==p||screen!=='levels')return;p.attempt=request.attempt;
   if(request.seeds&&p.species==='falcon'&&request.profile!==FALCON_ENERGY_VERSION){p.pinnedSeeds=[...request.seeds];trails.start(p.species,p.difficulty,request.baseSeed,p.pinnedSeeds);}
   else if(request.seeds)void showPreview(p,request.seeds);else trails.start(p.species,p.difficulty,request.baseSeed);
  }).catch(error=>{if(preparation!==p)return;previewError=String(error);preparation=null;renderLevels();});
 }catch(error){preparation=null;previewError=String(error);renderLevels();}
}
async function showPreview(p:PreviewContext,seeds:number[]):Promise<void>{
 try{
  // Never pin a worker result whose maps cannot actually be rendered.
  generatedLevels(p.species,{version:CURRENT_TRIP_VERSION,difficulty:p.difficulty,seeds});
  const pinned=await locked(()=>{
   if(JSON.stringify(readSession(storage))!==JSON.stringify(p.snapshot)||savedRaw()!==p.raw)throw Error('The preview changed. Select the level again.');
   return pinPreview(storage,p.species,p.difficulty,p.epoch,p.attempt,seeds,p.species==='falcon'?FALCON_ENERGY_VERSION:undefined);
  });
  if(preparation!==p||screen!=='levels')return;
  const levels=generatedLevels(p.species,{version:CURRENT_TRIP_VERSION,difficulty:p.difficulty,seeds:pinned});
  preview={...p,seeds:pinned,names:mapNames(p.species,p.difficulty,p.epoch,levels)};preparation=null;renderLevels();
 }catch(error){if(preparation!==p)return;previewError=String(error);preparationFailed=true;preparation=null;renderLevels();}
}
function finishPreview():void{
 if(screen!=='levels'||!preparation)return;
 const p=preparation,seeds=trails.peek(p.species,p.difficulty);
 if(trails.error){
  const error=trails.error;
  void (p.pinnedSeeds?locked(()=>{
   if(JSON.stringify(readSession(storage))!==JSON.stringify(p.snapshot)||savedRaw()!==p.raw)throw Error('The preview changed. Select the level again.');
   failFalconPreview(storage,p.difficulty,p.epoch,p.attempt,p.pinnedSeeds!);
  }):Promise.resolve()).catch(e=>String(e)).then(markError=>{if(preparation!==p)return;previewError=typeof markError==='string'?markError:error;preparationFailed=true;preparation=null;renderLevels();});return;
 }
 if(seeds)void showPreview(p,seeds);
}
async function startFresh():Promise<void>{
 if(screen!=='levels'||!preview||starting||progressBusy||progressError||saveConflict)return;
 const candidate=preview;starting=true;renderLevels();
 try{
  const result=await locked(()=>{
   const access=loadProfile(storage);
   if(!unlockedAnimals(access).has(candidate.species)||candidate.difficulty>availableLevel(access,candidate.species))throw Error('This level is locked.');
   const pinned=previewRequest(storage,candidate.species,candidate.difficulty,candidate.epoch);
   if(pinned.attempt!==candidate.attempt||JSON.stringify(pinned.seeds)!==JSON.stringify(candidate.seeds)||candidate.species==='falcon'&&pinned.profile!==FALCON_ENERGY_VERSION)throw Error('The preview changed. Select the level again.');
   const next=newGame(candidate.species,{version:CURRENT_TRIP_VERSION,difficulty:candidate.difficulty,seeds:candidate.seeds});
   return {next,session:startNamedGame(storage,candidate.snapshot,candidate.raw,next,candidate.names),access};
  });
  state=result.next;session=result.session;progress=result.access;best=loadBest(storage,state.species,state.trip?.difficulty,state.trip?.version);
  stopPreparation();preview=null;warning=boot.warning;runSaveWarning='';screen='run';render();focusHeading();
 }catch(error){
  preview=null;previewError=String(error);warning=previewError;
  try{readSession(storage);}catch{saveConflict=true;}
  if(savedRaw()!==candidate.raw)saveConflict=true;
 }finally{starting=false;if(screen==='levels')renderLevels();}
}
trails.onchange=finishPreview;
function toggleDistract():void {
  if(!state||saveConflict||screen!=='run'||document.querySelector('dialog[open]')||!abilityTargets(state).length)return;
  distractSelected=!distractSelected;updatePlaying();
}
function cancelFlightPreview():void{if(selectedFlight){selectedFlight=null;if(screen==='run'&&state?.status==='playing')updatePlaying();}}
function flightInput(dx:number,dy:number):void{
  if(!state||saveConflict||screen!=='run'||document.querySelector('dialog[open]'))return;
  const valid=flightChoices(state).some(p=>p.dx===dx&&p.dy===dy);
  if(flightInspect&&selectedFlight){
    const confirm=valid&&selectedFlight.dx===dx&&selectedFlight.dy===dy;selectedFlight=null;
    if(confirm)perform({type:'fly',dx,dy});else updatePlaying();return;
  }
  if(!valid)return;
  if(flightInspect){selectedFlight={dx,dy};updatePlaying();}else perform({type:'fly',dx,dy});
}
function directionInput(dx: number, dy: number,fast=false): void {
  if(!state)return;
  if(isFalcon(state)){
    const p=flightChoices(state).find(p=>fast?p.path.length===2&&p.heading.x===dx&&p.heading.y===dy:p.dx===dx&&p.dy===dy);
    if(p)flightInput(p.dx,p.dy);return;
  }
  const target=(automaticAbility(state)||distractSelected)&&abilityTargets(state).find(p=>p.x===state!.mouse.x+dx&&p.y===state!.mouse.y+dy);
  if(target)perform({type:targetAction(state),id:target.id,actor:target.actor});
  else if(!distractSelected&&!boundSelected)perform({type:'move',dx,dy});
}
const moves: Record<string, [number, number]> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0], northwest:[-1,-1], northeast:[1,-1], southwest:[-1,1], southeast:[1,1] };

app.addEventListener('click', event => {
  // A map release can replace the DOM. Its compatibility click must not activate a new death/ending button.
  if (mapClickPending && event.detail !== 0) { mapClickPending = false; event.preventDefault(); return; }
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-action]');
  if (!button || button.disabled) return;
  const action = button.dataset.action!;
  if(document.querySelector('dialog[open]'))return;
  if(action==='help'){
    const species=screen==='levels'?selectedSpecies:screen==='run'&&state?.status==='playing'?state.species??'mouse':null;
    if(!species)return;gesture.clear();stopSounds();
    openAnimalHelp(species,screen==='run'&&state?levelOf(state):undefined,()=>{gesture.clear();syncAnimation();},button,screen==='levels'||!!state&&usesFalconEnergy(state));syncAnimation();return;
  }
  prepareSounds(); // Also supports keyboard/assistive button activation without pointer events.
  if (moves[action]) {
    // Pointer gestures already resolve on pointerup; only keyboard/assistive clicks move here.
    if (event.detail !== 0 || boundSelected || distractSelected) return;
    const [dx, dy] = moves[action]; directionInput(dx, dy);
  }
  else if (ANIMALS.some(s=>action==='choose-'+s)) {
    if (screen !== 'choose') return;
    const species=action.slice(7) as Species;inspectedAnimal=species;
    if(!unlockedAnimals(progress).has(species)){renderChoice();app.querySelector<HTMLButtonElement>('[data-action="'+action+'"]')?.focus({preventScroll:true});return;}
    stopPreparation();preview=null;previewError='';selectedSpecies=species;selectedDifficulty=selectedLevels[species]??availableLevel(progress,species);screen='levels';render();focusHeading();
  }
  else if (action === 'difficulty' && screen === 'levels') {
    const level = Number(button.dataset.level);
    if (!selectedSpecies || progressBusy || progressError || !Number.isInteger(level) || level < 1 || level > availableLevel(progress, selectedSpecies)) return;
    selectedDifficulty = level; selectedLevels[selectedSpecies] = level;
    prepareFresh();
  }
  else if(action==='animals'){if(starting)return;stopPreparation();preview=null;screen='choose';render();app.querySelector<HTMLButtonElement>('[data-action="choose-'+selectedSpecies+'"]')?.focus({preventScroll:true});}
  else if(action==='claim-animal'){void syncProgress(null,{id:button.dataset.receipt!,child:button.dataset.child as Species});}
  else if(action==='retry-progress'){if(runSaveWarning)persist();else void syncProgress(state);}
  else if(action==='start-game'){void startFresh();}
  else if(action==='retry-generation'){prepareFresh(preparationFailed);}
  else if ((action === 'pounce' || action === 'swoop') && state && (action === 'pounce' ? isSnake(state) : isOwl(state))) {
    const target = strikeTargets(state)[0];
    if (target) perform({ type: action, dx: target.x - state.mouse.x, dy: target.y - state.mouse.y });
  }
  else if(action==='flight-preview'){
    flightInspect=!flightInspect;selectedFlight=null;
    try{storage.setItem(DATA_PREFIX+'falcon-preview:v1',flightInspect?'on':'off');}catch{/* Optional preference. */}
    updatePlaying();
  }
  else if(action==='fly-target'&&event.detail===0)flightInput(Number(button.dataset.dx),Number(button.dataset.dy));
  else if(action==='distract-toggle')toggleDistract();
  else if(action==='distract-target'&&event.detail===0){
    perform({type:targetAction(state!),id:button.dataset.id!,actor:button.dataset.actor as 'predator'|'prey'|'beetle'|'competitor'});$('#board').focus({preventScroll:true});
  }
  else if((action==='bound-toggle'||action==='vault-toggle')&&state&&(isRabbit(state)||isDeer(state))&&screen==='run'&&!saveConflict&&!document.querySelector('dialog[open]')){
    boundSelected=!boundSelected;updatePlaying();
  }
  else if ((action === 'bound-target'||action==='vault-target') && event.detail === 0) perform({type:action==='vault-target'?'vault':'bound',dx:Number(button.dataset.dx),dy:Number(button.dataset.dy)});
  else if (action === 'pounce-target' && event.detail === 0) perform({ type: state && isOwl(state) ? 'swoop' : 'pounce', dx: Number(button.dataset.dx), dy: Number(button.dataset.dy) });
  else if (action === 'zoom-out' || action === 'zoom-in' || action === 'zoom-fit') setZoom(action === 'zoom-fit' ? 1 : zoom * (action === 'zoom-in' ? 1.2 : 1 / 1.2));
  else if (action === 'curl' || action === 'unroll' || action === 'hide' || action === 'climb' || action === 'descend' || action==='stop' || action === 'wait' || action === 'continue' || action === 'retry') perform({ type: action });
  else if (action === 'home') { if(starting)return;stopSounds(); stopPreparation(); screen = 'title'; render(); focusHeading(); }
  else if (action === 'resume') { prepareSounds(); selectedSpecies = state?.species ?? 'mouse'; best = loadBest(storage, selectedSpecies, state?.trip?.difficulty, state?.trip?.version); screen = 'run'; if (state&&endedGame(state)) persist(); render(); focusHeading(); }
  else if (action === 'new') {
    if(starting)return;stopSounds(); stopPreparation();preview=null; choiceReturn = screen === 'run' ? 'run' : 'title';
    selectedSpecies = null; inspectedAnimal=null;selectedLevels = {}; screen = 'choose'; render(); focusHeading();
  } else if (action === 'cancel-choice') { screen = choiceReturn; render(); focusHeading(); }
  else if (action === 'reload') window.location.reload();
});
document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || screen !== 'run' || state?.status !== 'playing' || document.querySelector('dialog[open]')) return;
  prepareSounds();
  if ((isSquirrel(state)||isRaccoon(state)) && event.key.toLowerCase()==='c') { event.preventDefault(); if (!event.repeat) perform({type:state.climbed?'descend':'climb'}); return; }
  if(state.species==='hedgehog'&&event.key.toLowerCase()==='c'){event.preventDefault();if(!event.repeat)perform({type:playerCurled(state)?'unroll':'curl'});return;}
  if ((isFox(state)||state.species==='badger'||state.species==='moose') && event.key.toLowerCase()==='f') { event.preventDefault(); if (!event.repeat) toggleDistract(); return; }
  if(event.key==='Escape'&&selectedFlight){event.preventDefault();cancelFlightPreview();return;}
  if(event.key==='Enter'&&selectedFlight&&!(event.target instanceof HTMLButtonElement)){event.preventDefault();if(!event.repeat)perform({type:'fly',...selectedFlight});return;}
  if(event.key==='Escape'&&distractSelected){event.preventDefault();distractSelected=false;updatePlaying();return;}
  if(event.key==='Escape'&&boundSelected){event.preventDefault();boundSelected=false;updatePlaying();return;}
  const diagonals: Record<string, [number, number]> = { q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1] };
  if((state.species==='wolf'||isFalcon(state))&&diagonals[event.key.toLowerCase()]){event.preventDefault();if(!event.repeat){const [dx,dy]=diagonals[event.key.toLowerCase()];directionInput(dx,dy);}return;}
  if (isSnake(state) && diagonals[event.key.toLowerCase()]) {
    event.preventDefault(); if (!event.repeat) { const [dx, dy] = diagonals[event.key.toLowerCase()]; perform({ type: 'pounce', dx, dy }); } return;
  }
  const direction: Record<string, string> = { ArrowUp: 'north', ArrowDown: 'south', ArrowLeft: 'west', ArrowRight: 'east', w: 'north', s: 'south', a: 'west', d: 'east' };
  const d = direction[event.key] ?? direction[event.key.toLowerCase()];
  if (d) { event.preventDefault(); if (!event.repeat) { const [dx, dy] = moves[d]; if(isFalcon(state))directionInput(dx,dy,event.shiftKey);else if (event.shiftKey) perform({ type: isDeer(state)?'vault':isRabbit(state) ? 'bound' : isOwl(state) ? 'swoop' : 'pounce', dx: dx * 2, dy: dy * 2 }); else directionInput(dx, dy); } }
  else if (event.key.toLowerCase() === 'h' || (event.key === ' ' && !(event.target instanceof HTMLButtonElement))) {
    event.preventDefault(); if (!event.repeat) perform({ type: event.key === ' ' ? isFalcon(state)&&canStop(state)?'stop':'wait' : 'hide' });
  }
});
document.addEventListener('pointerdown',event=>{if(!document.querySelector('dialog[open]')&&!(event.target as Element).closest('.map-stage,[data-action="help"]'))cancelFlightPreview();});
app.addEventListener('pointerdown', event => {
  mapClickPending = false; // A fresh press may deliberately activate the newly shown controls.
  if (!document.hidden) prepareSounds();
  const stage = (event.target as Element).closest<HTMLElement>('.map-stage');
  if (!stage || event.button !== 0 || state?.status !== 'playing' || document.querySelector('dialog[open]')) return;
  mapClickPending = true;
  gesture.down(event.pointerId, { x: event.clientX, y: event.clientY }, zoom);
  stage.setPointerCapture(event.pointerId);
});
app.addEventListener('pointermove', event => {
  const next = gesture.move(event.pointerId, { x: event.clientX, y: event.clientY });
  if (next !== null) setZoom(next);
});
app.addEventListener('pointercancel', event => gesture.cancel(event.pointerId));
app.addEventListener('lostpointercapture', event => gesture.cancel(event.pointerId));
app.addEventListener('pointerup', event => {
  if (!document.hidden) prepareSounds(); // Touch activation is granted on release, not necessarily on press.
  const ended = gesture.up(event.pointerId, { x: event.clientX, y: event.clientY });
  if (!ended || !state || !view) return;
  if(distractSelected){
    if(ended.type==='tap'){
      const rect=$<HTMLCanvasElement>('#board').getBoundingClientRect(),p=boardPoint(view,ended.point.x-rect.left,ended.point.y-rect.top);
      const target=p&&abilityTargets(state).find(a=>a.x===p.x&&a.y===p.y);
      if(target)perform({type:targetAction(state),id:target.id,actor:target.actor});
    }return;
  }
  if (ended.type === 'swipe') directionInput(ended.dx, ended.dy);
  else {
    const rect = $<HTMLCanvasElement>('#board').getBoundingClientRect();
    const p = boardPoint(view, ended.point.x - rect.left, ended.point.y - rect.top);
    const ability=p&&automaticAbility(state)&&abilityTargets(state).find(a=>a.x===p.x&&a.y===p.y);
    if(isFalcon(state)){if(p)flightInput(p.x-state.mouse.x,p.y-state.mouse.y);else cancelFlightPreview();return;}
    if(ability)perform({type:targetAction(state),id:ability.id,actor:ability.actor});
    else if(p&&state.species==='wolf'&&wolfPath(state,Math.sign(p.x-state.mouse.x),Math.sign(p.y-state.mouse.y))?.some(q=>q.x===p.x&&q.y===p.y))directionInput(Math.sign(p.x-state.mouse.x),Math.sign(p.y-state.mouse.y));
    else if(p&&jumpPath(state,p.x-state.mouse.x,p.y-state.mouse.y))perform({type:isDeer(state)?'vault':'bound',dx:p.x-state.mouse.x,dy:p.y-state.mouse.y});
    else if(boundSelected)return; // Filtered-out map cells must not fall back to a one-step walk.
    else if (p && strikePath(state, p.x - state.mouse.x, p.y - state.mouse.y)) perform({ type: isOwl(state) ? 'swoop' : 'pounce', dx: p.x - state.mouse.x, dy: p.y - state.mouse.y });
    else if(p&&Math.abs(p.x-state.mouse.x)===1&&Math.abs(p.y-state.mouse.y)===1&&canMove(state,p.x-state.mouse.x,p.y-state.mouse.y))directionInput(p.x-state.mouse.x,p.y-state.mouse.y);
    else { const direction = p && tapDirection(state.mouse, p); if (direction) perform({ type: 'move', ...direction }); }
  }
});
app.addEventListener('close', () => { gesture.clear(); syncAnimation(); }, true);
window.addEventListener('blur', () => gesture.clear());
window.addEventListener('pagehide', () => { trails.stop(); stopSounds(); });
document.addEventListener('visibilitychange', () => {
  gesture.clear();
  if (document.hidden) { stopSounds(); trails.stop(); }
  else if (screen === 'levels' && preparation && !saveConflict) prepareFresh();
  syncAnimation();
});
motion.addEventListener('change', () => { redrawBoard(); syncAnimation(); });
// Another tab may update the save. Do not silently overwrite an active trip.
window.addEventListener('storage', event => {
  if(event.key===PROFILE_KEY){void syncProgress(null);return;}
  if(event.key===SESSION_KEY){if(screen==='levels'){stopPreparation();preview=null;previewError='Game progress changed. Select the level again.';renderLevels();}return;}
  if (event.key === SAVE_KEY || event.key === null) {
    saveConflict = true; stopSounds(); trails.stop();
    warning = 'Another tab changed this trip. Play is paused to protect its progress.';
    const el = app.querySelector<HTMLElement>('.storage-warning');
    if (el) {
      el.hidden = false;
      $('#storage-warning-text').textContent = gameCopy(warning);
      $<HTMLButtonElement>('[data-action="reload"]').hidden = false;
    }
  }
});
void spritesReady.then(async()=>{
 try{
  await locked(()=>{recoverStart(storage);loaded=loadRun(storage);state=loaded.state;
   if(state&&!unlockedAnimals(progress).has(state.species??'mouse'))state=null;
   session=adoptGame(storage,state);best=loadBest(storage,state?.species,state?.trip?.difficulty,state?.trip?.version);
  });
  if(state&&isVictory(state))best=recordBest(storage,state);
  await syncProgress(state);
 }catch(error){progressError=String(error);warning=progressError;saveConflict=true;}
 render();
});
