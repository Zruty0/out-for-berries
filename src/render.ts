import { stunned } from './game/thicket-effects';
import { onRock } from './game/rock-rules';
import { isFalcon,flightChoices, wolfPath, curled,dazeTargets,chargeTargets, planCompetitors, isDeer,isBobcat,vaultTargets, isRaccoon, distractTargets, boundTargets, isRabbit, canMove, visibleAnimal, rustles, isSnake, isSquirrel, isOwl, isFox, sightRadius, key, levelOf, planPrey, planSnakes, strikeTargets, tileAt, visibleTiles } from './game/engine';
import type { PreyPlan, SnakePlan } from './game/engine';
import { drawSprite } from './sprites';
import { rockSprite } from './sprite-art';
import type { Facing, GameState, Species } from './game/types';
import { boardLayout } from './view';
import type { BoardView } from './view';
const C = { ground: '#334d3b', grass: '#416544', rock: '#23382f', unknown: '#172c27', ink: '#e9e9ce', berry: '#e79ba7', seed: '#edcd83', mouse: '#ddd1b6', snake: '#ed8d80' };

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, rotation = 0): void {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2); ctx.fill();
}
export function drawMouse(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, hidden = false, facing: Facing = 'left'): void {
  if (drawSprite('mouse', ctx, x, y, s, hidden, facing)) return;
  ctx.save();
  ctx.globalAlpha = hidden ? 0.62 : 1;
  ctx.strokeStyle = '#c8a5a0'; ctx.lineWidth = s * 0.045; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + s * .2); ctx.bezierCurveTo(x - s * .25, y + s * .46, x + s * .3, y + s * .47, x + s * .3, y + s * .29); ctx.stroke();
  ellipse(ctx, x, y + s * .05, s * .18, s * .25, C.mouse);
  ellipse(ctx, x - s * .14, y - s * .16, s * .105, s * .11, '#cbbda6');
  ellipse(ctx, x + s * .14, y - s * .16, s * .105, s * .11, '#cbbda6');
  ellipse(ctx, x - s * .14, y - s * .16, s * .065, s * .07, '#d9a9a4');
  ellipse(ctx, x + s * .14, y - s * .16, s * .065, s * .07, '#d9a9a4');
  ellipse(ctx, x, y - s * .12, s * .14, s * .16, C.mouse);
  ellipse(ctx, x - s * .065, y - s * .16, s * .025, s * .03, '#182e29');
  ellipse(ctx, x + s * .065, y - s * .16, s * .025, s * .03, '#182e29');
  ellipse(ctx, x, y - s * .265, s * .035, s * .025, '#e6a1ab');
  ctx.restore();
}
// World cells and touch targets never shrink: only prey artwork uses these scale factors.
export const CREATURE_SCALE = { mousePlayer: 1, snakePlayer: 1, mousePrey: .55, lizardPrey: .60, beetle: .60 } as const;
export function drawPlayerSnake(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, hidden = false, facing: Facing = 'left'): void {
  if (drawSprite('snake', ctx, x, y, s, hidden, facing)) return;
  ctx.save(); ctx.globalAlpha = hidden ? .62 : 1;
  ctx.lineCap = 'round'; ctx.lineWidth = s * .19; ctx.strokeStyle = '#b8ce85';
  ctx.beginPath(); ctx.moveTo(x - s * .35, y + s * .25);
  ctx.bezierCurveTo(x + s * .4, y + s * .38, x - s * .4, y - s * .22, x + s * .16, y - s * .2); ctx.stroke();
  ctx.lineWidth = s * .04; ctx.strokeStyle = '#657e4b'; ctx.stroke();
  ellipse(ctx, x + s * .23, y - s * .19, s * .15, s * .12, '#d0df9e');
  ellipse(ctx, x + s * .25, y - s * .24, s * .025, s * .027, '#20352d');
  ctx.strokeStyle = '#e7b59e'; ctx.lineWidth = s * .025;
  ctx.beginPath(); ctx.moveTo(x + s * .36, y - s * .18); ctx.lineTo(x + s * .43, y - s * .18); ctx.stroke();
  ctx.restore();
}
export function drawSquirrel(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, hidden = false, facing: Facing = 'left'): void {
  if (drawSprite('squirrel',ctx,x,y,s,hidden,facing)) return;
  ctx.save(); ctx.translate(x,y); ctx.scale(facing === 'right' ? -1 : 1,1);
  ellipse(ctx,s*.20,-s*.10,s*.19,s*.34,'#c87b43',.35);
  ellipse(ctx,0,s*.10,s*.28,s*.19,'#dc945a');
  ellipse(ctx,-s*.23,0,s*.15,s*.14,'#e8ad72');
  ellipse(ctx,-s*.26,-s*.15,s*.05,s*.11,'#c87b43');
  ellipse(ctx,-s*.28,-s*.03,s*.025,s*.025,'#273c30'); ctx.restore();
}
function drawClimbedIndicator(ctx:CanvasRenderingContext2D,x:number,y:number,s:number):void {
  ctx.strokeStyle='#f5df9f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-s*.25,y+s*.25);ctx.lineTo(x+s*.25,y+s*.25);ctx.stroke();
}
export function drawFox(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, hidden=false, facing:Facing='left'): void {
  if (!drawSprite('fox',ctx,x,y,s,hidden,facing)) drawSquirrel(ctx,x,y,s,hidden,facing);
}
export function drawDeer(ctx:CanvasRenderingContext2D,x:number,y:number,s:number,hidden=false,facing:Facing='left'):void{
  if(drawSprite('deer',ctx,x,y,s,hidden,facing))return;
  ctx.save();ctx.translate(x,y);ctx.scale(facing==='right'?-1:1,1);
  ellipse(ctx,0,s*.05,s*.3,s*.2,'#c99665');ellipse(ctx,-s*.26,-s*.18,s*.13,s*.2,'#d6ac80');
  ctx.strokeStyle='#ad7e54';ctx.lineWidth=s*.05;ctx.beginPath();
  for(const dx of [-.2,.18]){ctx.moveTo(s*dx,s*.15);ctx.lineTo(s*dx,s*.43);}
  ctx.moveTo(-s*.3,-s*.3);ctx.lineTo(-s*.35,-s*.47);ctx.stroke();ctx.restore();
}
function drawThicketBeetle(ctx:CanvasRenderingContext2D,x:number,y:number,s:number):void{
  if(!drawSprite('hedgehog-beetle',ctx,x,y,s*.6))drawBeetle(ctx,x,y,s);
}
export function drawHedgehog(ctx:CanvasRenderingContext2D,x:number,y:number,s:number,hidden=false,facing:Facing='left',rolled=false):void{
  if(drawSprite(rolled?'curled':'hedgehog',ctx,x,y,s,hidden,facing))return;
  ellipse(ctx,x,y,s*.35,s*.28,'#93704f');if(!rolled)drawMouse(ctx,x-s*.18,y+s*.08,s*.5,hidden,facing);
}
export function drawBadger(ctx:CanvasRenderingContext2D,x:number,y:number,s:number,hidden=false,facing:Facing='left'):void{
  if(!drawSprite('badger',ctx,x,y,s,hidden,facing))drawPlayerRaccoon(ctx,x,y,s,hidden,facing);
}
export function drawWolf(ctx:CanvasRenderingContext2D,x:number,y:number,s:number,hidden=false,facing:Facing='left'):void{
  if(!drawSprite('wolf',ctx,x,y,s,hidden,facing))drawFox(ctx,x,y,s,hidden,facing);
}
export function drawBear(ctx:CanvasRenderingContext2D,x:number,y:number,s:number,hidden=false,facing:Facing='left'):void{
  if(!drawSprite('bear',ctx,x,y,s,hidden,facing))drawBadger(ctx,x,y,s,hidden,facing);
}
export function drawMoose(ctx:CanvasRenderingContext2D,x:number,y:number,s:number,hidden=false,facing:Facing='left'):void{
  if(!drawSprite('moose',ctx,x,y,s,hidden,facing))drawDeer(ctx,x,y,s,hidden,facing);
}
export function drawBobcat(ctx:CanvasRenderingContext2D,x:number,y:number,s:number,hidden=false,facing:Facing='left'):void{
  if(drawSprite('bobcat',ctx,x,y,s,hidden,facing))return;
  ctx.save();ctx.translate(x,y);ctx.scale(facing==='right'?-1:1,1);
  ellipse(ctx,0,s*.08,s*.3,s*.22,'#b38d66');ellipse(ctx,-s*.23,-s*.08,s*.17,s*.17,'#d2b18c');
  for(const dx of [-.33,-.13])ellipse(ctx,s*dx,-s*.24,s*.05,s*.11,'#82654e');
  for(const dx of [-.2,.19])ellipse(ctx,s*dx,s*.28,s*.07,s*.13,'#b38d66');ctx.restore();
}
export function drawPlayerRaccoon(ctx:CanvasRenderingContext2D,x:number,y:number,s:number,hidden=false,facing:Facing='left'):void {
  if(!drawSprite('raccoon',ctx,x,y,s,hidden,facing))drawMouse(ctx,x,y,s,hidden,facing);
}
export function drawFalcon(ctx:CanvasRenderingContext2D,x:number,y:number,s:number,hidden=false,facing:Facing='left'):void{
  if(!drawSprite('falcon',ctx,x,y,s,hidden,facing))drawOwl(ctx,x,y,s,hidden,facing);
}
export function drawOwl(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, hidden=false, facing:Facing='left'): void {
  if (!drawSprite('owl',ctx,x,y,s,hidden,facing)) { ellipse(ctx,x,y,s*.25,s*.38,'#a8b1a6'); ellipse(ctx,x-s*.1,y-s*.15,s*.04,s*.05,'#ecc86e'); ellipse(ctx,x+s*.1,y-s*.15,s*.04,s*.05,'#ecc86e'); }
}
export function drawRabbit(ctx:CanvasRenderingContext2D,x:number,y:number,s:number,hidden=false,facing:Facing='left'):void {
  if(drawSprite('rabbit',ctx,x,y,s,hidden,facing))return;
  ctx.save();ctx.translate(x,y);ctx.scale(facing==='right'?-1:1,1);
  ellipse(ctx,0,s*.12,s*.32,s*.22,'#c7d4da');ellipse(ctx,-s*.23,0,s*.15,s*.17,'#e6ecdf');
  ellipse(ctx,-s*.25,-s*.26,s*.06,s*.22,'#c7d4da',-.15);ellipse(ctx,-s*.10,-s*.24,s*.06,s*.22,'#c7d4da',.15);
  ellipse(ctx,-s*.29,-s*.035,s*.025,s*.03,'#20352d');ctx.restore();
}
function drawForage(ctx:CanvasRenderingContext2D,x:number,y:number,s:number,kind:'shoots'|'clover'|'dandelion'|'leaves'='clover'):void {
  if(drawSprite(kind,ctx,x,y,s*.72))return;
  if(kind==='dandelion')ellipse(ctx,x,y-s*.1,s*.18,s*.18,'#efc63d');
  else for(const dx of [-.12,0,.12])ellipse(ctx,x+s*dx,y,s*.1,s*.19,'#b9d67a',dx*3);
  ctx.fillStyle='#b9d67a';ctx.fillRect(x-s*.025,y,s*.05,s*.25);
}
function drawTree(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.fillStyle='#a58253'; ctx.fillRect(x-s*.065,y-s*.02,s*.13,s*.42);
  ellipse(ctx,x-s*.16,y-s*.10,s*.24,s*.22,'#547844');
  ellipse(ctx,x+s*.16,y-s*.09,s*.23,s*.24,'#68874e');
  ellipse(ctx,x,y-s*.23,s*.24,s*.20,'#83a05a');
}
function drawAcorn(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  if(drawSprite('acorn',ctx,x,y,s*.65))return;
  ellipse(ctx,x,y+s*.07,s*.14,s*.18,'#dba65f');
  ellipse(ctx,x,y-s*.08,s*.18,s*.09,'#91653e');
  ctx.fillStyle='#d3b788'; ctx.fillRect(x-s*.025,y-s*.22,s*.05,s*.09);
}
function drawMushroom(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  if(drawSprite('mushroom',ctx,x,y,s*.65))return;
  ctx.fillStyle='#ead4aa'; ctx.fillRect(x-s*.06,y-s*.02,s*.12,s*.25);
  ellipse(ctx,x,y-s*.07,s*.23,s*.14,'#c78b68');
  ellipse(ctx,x-s*.08,y-s*.12,s*.04,s*.025,'#f2d6a7');
}
function drawWoodlandPredator(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, plan: SnakePlan, facing?: Facing): void {
  ctx.strokeStyle='#ef9984'; ctx.fillStyle='rgba(225,86,76,.15)'; ctx.lineWidth=1.6;
  ctx.beginPath(); ctx.roundRect(x-s*.45,y-s*.45,s*.9,s*.9,s*.15); ctx.fill(); ctx.stroke();
  const kind=plan.kind ?? 'fox';
  if (!drawSprite(kind,ctx,x,y,s,false,facing)) {
    ellipse(ctx,x,y,s*.28,s*.28,kind === 'owl' ? '#a7aba5' : '#db8d50');
    ctx.fillStyle='#192e29'; ctx.font='bold '+s*.28+'px sans-serif'; ctx.textAlign='center'; ctx.fillText(kind === 'owl' ? 'O' : 'F',x,y+s*.09);
  }
  awareness(ctx,x,y,s,plan.seesMouse,'#ffe3d6');
}
function drawEgg(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  if(drawSprite('egg',ctx,x,y,s*.65))return;
  ellipse(ctx, x, y, s * .15, s * .2, '#f1dfb6', -.2);
  ellipse(ctx, x - s * .04, y - s * .05, s * .025, s * .035, '#b79e78');
  ellipse(ctx, x + s * .06, y + s * .07, s * .02, s * .025, '#b79e78');
}
function drawLizard(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, facing: Facing = 'left'): void {
  if (drawSprite('lizard', ctx, x, y, s, false, facing)) return;
  // Low, side-to-side crawling silhouette: pointed snout, long tapered tail, bent legs and tiny toes.
  ctx.save(); ctx.translate(x, y); ctx.rotate(-.28); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.fillStyle = '#a1b96d';
  ctx.beginPath(); ctx.moveTo(-s * .13, -s * .055);
  ctx.bezierCurveTo(-s * .42, -s * .05, -s * .29, s * .30, -s * .64, s * .24);
  ctx.bezierCurveTo(-s * .35, s * .42, -s * .27, s * .10, -s * .12, s * .07);
  ctx.closePath(); ctx.fill();
  // Four distinct elbows/knees, with three fine toes at each foot.
  for (const side of [-1, 1]) for (const front of [false, true]) {
    const hip = front ? .09 : -.16, elbow = front ? .02 : -.22, foot = front ? .18 : -.35;
    ctx.strokeStyle = '#91a760'; ctx.lineWidth = s * .055;
    ctx.beginPath(); ctx.moveTo(s * hip, side * s * .055);
    ctx.lineTo(s * elbow, side * s * .16); ctx.lineTo(s * foot, side * s * .23); ctx.stroke();
    ctx.strokeStyle = '#d3d19b'; ctx.lineWidth = Math.max(.55, s * .018);
    for (const toe of [-1, 0, 1]) {
      ctx.beginPath(); ctx.moveTo(s * foot, side * s * .23);
      ctx.lineTo(s * (foot + .055 + toe * .03), side * s * (.27 + (toe === 0 ? .02 : 0))); ctx.stroke();
    }
  }
  ellipse(ctx, -s * .035, 0, s * .23, s * .085, '#b5c77c');
  // Angular, earless head, not a round mammal face.
  ctx.fillStyle = '#c5d28a'; ctx.beginPath(); ctx.moveTo(s * .12, -s * .06);
  ctx.lineTo(s * .27, -s * .085); ctx.lineTo(s * .41, -s * .018);
  ctx.lineTo(s * .30, s * .06); ctx.lineTo(s * .12, s * .06); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e1d89a'; ctx.lineWidth = Math.max(.7, s * .027);
  ctx.beginPath(); ctx.moveTo(-s * .23, s * .005); ctx.quadraticCurveTo(0, -s * .02, s * .25, -s * .015); ctx.stroke();
  for (const side of [-1, 1]) {
    ellipse(ctx, s * .265, side * s * .048, s * .017, s * .015, '#243a2a');
    for (const dx of [-.13, -.04, .05]) ellipse(ctx, s * dx, side * s * .05, s * .018, s * .012, '#788e53');
  }
  ctx.strokeStyle = '#6c824b'; ctx.lineWidth = Math.max(.5, s * .015);
  ctx.beginPath(); ctx.moveTo(s * .31, s * .025); ctx.lineTo(s * .38, -s * .005); ctx.stroke();
  ctx.restore();
}
function awareness(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, sees: boolean, color: string, fleeing=false): void {
  ctx.save(); ctx.fillStyle = color; ctx.font = 'bold ' + Math.max(9, s * .28) + 'px sans-serif'; ctx.textAlign = 'center';
  ctx.strokeStyle = C.unknown; ctx.lineWidth = Math.max(2, s * .07); ctx.lineJoin = 'round';
  const mark=sees?(fleeing?'»':'!'):'?';
  ctx.strokeText(mark, x - s * .31, y - s * .22);
  ctx.fillText(mark, x - s * .31, y - s * .22); ctx.restore();
}
function drawRaccoon(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, plan: SnakePlan, time: number, reduced: boolean, facing: Facing = 'left'): void {
  const pulse = reduced ? .5 : .5 + Math.sin(time / 420) * .5;
  ctx.fillStyle = 'rgba(225,86,76,' + (.11 + pulse * .08) + ')';
  ctx.strokeStyle = 'rgba(242,136,119,' + (.55 + pulse * .3) + ')'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x - s * .45, y - s * .45, s * .9, s * .9, s * .15); ctx.fill(); ctx.stroke();
  if (!drawSprite('raccoon', ctx, x, y, s, false, facing)) {
    ellipse(ctx, x + s * .23, y + s * .22, s * .13, s * .24, '#8b8f86', -.65);
    ctx.strokeStyle = '#3b4440'; ctx.lineWidth = s * .06;
    for (const d of [.12, .24, .36]) { ctx.beginPath(); ctx.moveTo(x + s * .14, y + s * d); ctx.lineTo(x + s * .32, y + s * (d - .1)); ctx.stroke(); }
    ellipse(ctx, x - s * .03, y + s * .08, s * .23, s * .29, '#a3a497');
    ellipse(ctx, x - s * .18, y - s * .25, s * .085, s * .10, '#bbb8a5');
    ellipse(ctx, x + s * .14, y - s * .25, s * .085, s * .10, '#bbb8a5');
    ellipse(ctx, x - s * .02, y - s * .16, s * .23, s * .18, '#ccc7b3');
    ellipse(ctx, x - s * .02, y - s * .18, s * .21, s * .075, '#33403b');
    for (const dx of [-.11, .07]) ellipse(ctx, x + s * dx, y - s * .19, s * .025, s * .025, '#f8e6bc');
    ellipse(ctx, x - s * .02, y - s * .04, s * .055, s * .04, '#26342e');
  }
  awareness(ctx, x, y, s, plan.seesMouse, '#ffe3d6');
}
function drawBerry(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  if(drawSprite('berry',ctx,x,y,s*.65))return;
  ellipse(ctx, x + s * .07, y - s * .18, s * .12, s * .05, '#adc77e', -.5);
  ellipse(ctx, x - s * .08, y - s * .02, s * .12, s * .12, '#d6758d');
  ellipse(ctx, x + s * .08, y, s * .12, s * .12, C.berry);
  ellipse(ctx, x, y + s * .12, s * .12, s * .12, '#f0b6bc');
  ellipse(ctx, x - s * .1, y - s * .06, s * .025, s * .025, '#ffe1d7');
}
function drawArrow(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, dx: number, dy: number, color: string, opacity: number): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2);
  ctx.globalAlpha *= opacity; ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, -s * .29); ctx.lineTo(s * .23, -s * .04);
  ctx.lineTo(s * .08, -s * .04); ctx.lineTo(s * .08, s * .24);
  ctx.lineTo(-s * .08, s * .24); ctx.lineTo(-s * .08, -s * .04);
  ctx.lineTo(-s * .23, -s * .04); ctx.closePath(); ctx.fill(); ctx.restore();
}
function drawSnake(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, plan: SnakePlan, time: number, reducedMotion: boolean, facing: Facing = 'left'): void {
  // Gentle breathing glow, never a flashing alarm. Geometry and turns stay unchanged.
  const pulse = reducedMotion ? .5 : (.5 + Math.sin(time / 420) * .5);
  const wiggle = reducedMotion ? 0 : Math.sin(time / 350) * s * .025;
  ctx.fillStyle = 'rgba(225,86,76,' + (.11 + pulse * .08) + ')';
  ctx.strokeStyle = 'rgba(242,136,119,' + (.55 + pulse * .3) + ')'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x - s * .45, y - s * .45, s * .9, s * .9, s * .15); ctx.fill(); ctx.stroke();
  if (!drawSprite('snake', ctx, x, y, s, false, facing)) {
    ctx.lineCap = 'round'; ctx.lineWidth = s * .14; ctx.strokeStyle = C.snake;
    ctx.beginPath(); ctx.moveTo(x - s * .26, y + s * .18 + wiggle);
    ctx.bezierCurveTo(x + s * .28, y + s * .3, x - s * .35, y - s * .13, x + s * .15, y - s * .13); ctx.stroke();
    ellipse(ctx, x + s * .19, y - s * .13, s * .13, s * .095, '#f3b19b');
    ellipse(ctx, x + s * .22, y - s * .17, s * .022, s * .022, '#302321');
  }
  ctx.fillStyle = '#ffe3d6'; ctx.font = 'bold ' + Math.max(9, s * .3) + 'px sans-serif';
  ctx.textAlign = 'center';
  // Supplied artwork can sit beneath this mark; retain contrast against pale scales.
  ctx.strokeStyle = C.unknown; ctx.lineWidth = Math.max(2, s * .07); ctx.lineJoin = 'round';
  ctx.strokeText(plan.seesMouse ? '!' : '?', x - s * .27, y - s * .19);
  ctx.fillText(plan.seesMouse ? '!' : '?', x - s * .27, y - s * .19);
}
function drawBeetle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, facing: Facing = 'left'): void {
  if (drawSprite('beetle', ctx, x, y, s * CREATURE_SCALE.beetle, false, facing)) return;
  ctx.lineWidth = s * .035; ctx.strokeStyle = '#dac49c';
  for (const n of [-1, 0, 1]) {
    ctx.beginPath(); ctx.moveTo(x - s * .18, y + n * s * .1); ctx.lineTo(x + s * .18, y + n * s * .1); ctx.stroke();
  }
  ellipse(ctx, x, y, s * .115, s * .17, '#b7ac76');
  ctx.strokeStyle = '#334d3b'; ctx.beginPath(); ctx.moveTo(x, y - s * .13); ctx.lineTo(x, y + s * .13); ctx.stroke();
  ellipse(ctx, x, y - s * .18, s * .07, s * .06, '#d7c591');
}
export function drawBoard(canvas: HTMLCanvasElement, state: GameState, options: { selectedFlight?:{dx:number;dy:number}; distractSelected?:boolean; boundSelected?:boolean; zoom?: number; time?: number; reducedMotion?: boolean; plans?: SnakePlan[]; preyPlans?: PreyPlan[] } = {}): BoardView {
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = C.unknown; ctx.fillRect(0, 0, w, h);
  const level = levelOf(state);
  // Listen may mark cells outside vision. Fit the temporary sounds, but never expand visibleTiles().
  const framing = Math.max(sightRadius(state), ...(state.heard??[]).map(p=>Math.max(Math.abs(p.x-state.mouse.x),Math.abs(p.y-state.mouse.y))));
  const view = boardLayout(w, h, level, state.mouse, options.zoom, framing);
  const { tile, cols, rows, cameraX, cameraY, left, top } = view;
  const plans = options.plans ?? planSnakes(state);
  const preyPlans = options.preyPlans ?? planPrey(state, plans);
  const landings = new Set([...strikeTargets(state),...(state.species==='badger'?dazeTargets(state):state.species==='moose'?chargeTargets(state):options.distractSelected?distractTargets(state):[])].map(key));
  const flights=flightChoices(state),selected=options.selectedFlight&&flights.find(p=>p.dx===options.selectedFlight!.dx&&p.dy===options.selectedFlight!.dy);
  const bounds = new Set((isDeer(state)?vaultTargets(state):boundTargets(state)).map(key));
  const seen = new Set(state.seen), visible = visibleTiles(state);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const p = { x: cameraX + col, y: cameraY + row }, k = key(p);
      const x = left + col * tile, y = top + row * tile, cx = x + tile / 2, cy = y + tile / 2;
      const known = seen.has(k), lit = visible.has(k), terrain = tileAt(level, p)!;
      ctx.save();
      if (known) {
        ctx.globalAlpha = lit ? 1 : .32;
        ctx.fillStyle = terrain === 'rock' ? C.rock : terrain === 'grass' ? C.grass : C.ground;
        ctx.beginPath(); ctx.roundRect(x + 1, y + 1, tile - 2, tile - 2, 4); ctx.fill();
        if (terrain === 'rock') {
          if (!drawSprite(rockSprite(level.id, p.x, p.y), ctx, cx, cy, tile)) {
            ellipse(ctx, cx, cy, tile * .33, tile * .29, '#3d5143', .2);
            ellipse(ctx, cx - tile * .06, cy - tile * .08, tile * .22, tile * .14, '#4c6050', -.3);
          }
        } else if (terrain === 'tree') {
          if (!drawSprite(level.treeKinds?.[key(p)] ?? 'oak',ctx,cx,cy,tile)) drawTree(ctx,cx,cy,tile);
        } else if (terrain === 'grass') {
          ctx.strokeStyle = '#82a365'; ctx.lineWidth = 1.4;
          for (let j = 0; j < 4; j++) {
            const gx = x + tile * (.22 + j * .18), gy = y + tile * (.55 + (j % 2) * .15);
            ctx.beginPath(); ctx.moveTo(gx - 3, gy - 7); ctx.lineTo(gx, gy); ctx.lineTo(gx + 4, gy - 10); ctx.stroke();
          }
        } else if (terrain === 'exit') {
          ctx.fillStyle = '#d6c78e'; ctx.beginPath(); ctx.roundRect(x + tile * .18, y + tile * .12, tile * .64, tile * .76, 6); ctx.fill();
          ctx.strokeStyle = '#334638'; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(cx, cy + tile * .16); ctx.lineTo(cx, cy - tile * .17); ctx.moveTo(cx - tile * .12, cy - tile * .03); ctx.lineTo(cx, cy - tile * .17); ctx.lineTo(cx + tile * .12, cy - tile * .03); ctx.stroke();
        } else {
          ctx.fillStyle = '#4b6547';
          const offset = ((p.x * 7 + p.y * 3) % 5) / 10;
          ctx.fillRect(x + tile * (.2 + offset), y + tile * .7, 2, 2);
        }
        const dx = p.x - state.mouse.x, dy = p.y - state.mouse.y;
        if (lit && !options.distractSelected && ((!options.boundSelected&&(state.species==='wolf'?wolfPath(state,Math.sign(dx),Math.sign(dy))?.some(q=>q.x===p.x&&q.y===p.y):canMove(state,dx,dy)))||bounds.has(k))) {
          ctx.fillStyle = options.boundSelected&&bounds.has(k) ? 'rgba(219,231,153,.20)' : state.species==='wolf'?'rgba(192,221,245,.10)':'rgba(239,239,198,.10)';
          ctx.beginPath(); ctx.roundRect(x + 2, y + 2, tile - 4, tile - 4, 4); ctx.fill();
          drawArrow(ctx, cx, cy, tile, dx, dy, state.species==='wolf'?'#c0ddf5':'#f2efd1', .32);
        }
        if (lit && landings.has(k)) {
          ctx.fillStyle = 'rgba(219,231,153,.20)'; ctx.strokeStyle = '#dbe799'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.roundRect(x + 3, y + 3, tile - 6, tile - 6, 5); ctx.fill(); ctx.stroke();
          drawArrow(ctx, cx - Math.sign(dx) * tile * .25, cy - Math.sign(dy) * tile * .25, tile * .55, dx, dy, '#e6edb5', .4);
        }
        if (lit) {
          const food = state.food.find(f => f.x === p.x && f.y === p.y);
          if(food?.kind==='shoots'||food?.kind==='clover'||food?.kind==='dandelion'||food?.kind==='leaves')drawForage(ctx,cx,cy,tile,food.kind);
          if(food&&['earthworm','caterpillar','twigs'].includes(food.kind)){
            if(!drawSprite(food.kind as 'earthworm'|'caterpillar'|'twigs',ctx,cx,cy,tile*.65))ellipse(ctx,cx,cy,tile*.2,tile*.08,food.kind==='earthworm'?'#e999a5':'#9fc561');
          }
          if (food?.kind === 'acorn') drawAcorn(ctx,cx,cy,tile);
          if (food?.kind === 'mushroom') drawMushroom(ctx,cx,cy,tile);
          if (food?.kind === 'egg') drawEgg(ctx, cx, cy, tile);
          if (food?.kind === 'berry') drawBerry(ctx, cx, cy, tile);
          if (food?.kind === 'seed' && !drawSprite('seed', ctx, cx, cy, tile * .65)) {
            ellipse(ctx, cx - tile * .08, cy + tile * .03, tile * .07, tile * .13, C.seed, -.5);
            ellipse(ctx, cx + tile * .09, cy - tile * .05, tile * .07, tile * .13, '#d8b76e', .5);
          }
        }
      } else {
        ctx.fillStyle = '#254036'; ctx.beginPath(); ctx.arc(cx, cy, 1.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }
  if(isFalcon(state)){
    for(const p of flights){
      const x=left+(p.x-cameraX)*tile,y=top+(p.y-cameraY)*tile;
      ctx.strokeStyle=p.captures.length?'#dbe799':'#c0ddf5';ctx.lineWidth=1.5;ctx.strokeRect(x+3,y+3,tile-6,tile-6);
      drawArrow(ctx,x+tile*.5,y+tile*.5,tile,p.heading.x,p.heading.y,ctx.strokeStyle,.3);
      ctx.fillStyle='#172c27';ctx.fillRect(x+tile*.7,y+tile*.02,tile*.28,tile*.32);ctx.fillStyle='#f5e8c7';ctx.font='bold '+tile*.26+'px sans-serif';ctx.textAlign='center';ctx.fillText(String(p.path.length),x+tile*.84,y+tile*.28);
    }
    if(selected){
      let from=state.mouse;for(const p of selected.path){
        ctx.fillStyle='rgba(219,231,153,.24)';ctx.fillRect(left+(p.x-cameraX)*tile+2,top+(p.y-cameraY)*tile+2,tile-4,tile-4);
        drawArrow(ctx,left+(from.x-cameraX+.5+(p.x-from.x)*.6)*tile,top+(from.y-cameraY+.5+(p.y-from.y)*.6)*tile,tile*.8,p.x-from.x,p.y-from.y,'#dbe799',.3);from=p;
      }
      ctx.strokeStyle='#dbe799';ctx.lineWidth=1.5;ctx.setLineDash([3,3]);
      for(const p of selected.arc)ctx.strokeRect(left+(p.x-cameraX)*tile+3,top+(p.y-cameraY)*tile+3,tile-6,tile-6);
      ctx.setLineDash([]);
    }
  }
  // Visible animals advertise planned movement; prey may brake for a new blockage. Never reveal fogged animals.
  ctx.save(); ctx.beginPath(); ctx.rect(left, top, cols * tile, rows * tile); ctx.clip();
  for (const plan of plans) {
    if (!visibleAnimal(state,state.snakes.find(p=>p.id===plan.id)??plan.from,visible)) continue;
    const cx = left + (plan.from.x - cameraX + .5) * tile, cy = top + (plan.from.y - cameraY + .5) * tile;
    for (const p of plan.danger??[]) if (visible.has(key(p))) {
      ctx.fillStyle='rgba(247,119,96,.25)'; ctx.fillRect(left+(p.x-cameraX)*tile+2,top+(p.y-cameraY)*tile+2,tile-4,tile-4);
    }
    for (const p of plan.arc??[]) if (visible.has(key(p))) {
      ctx.strokeStyle='#f0b78b'; ctx.lineWidth=1.5; ctx.setLineDash([3,3]);
      ctx.strokeRect(left+(p.x-cameraX)*tile+3,top+(p.y-cameraY)*tile+3,tile-6,tile-6); ctx.setLineDash([]);
    }
    if (plan.kind==='falcon') {
      let from=plan.from;
      for (const p of plan.path??[]) {
        const dx=p.x-from.x,dy=p.y-from.y;
        drawArrow(ctx,left+(from.x-cameraX+.5+dx*.66)*tile,top+(from.y-cameraY+.5+dy*.66)*tile,tile*.8,dx,dy,'#ff8d80',.35);from=p;
      }
    } else if (plan.to) {
      const dx = plan.to.x - plan.from.x, dy = plan.to.y - plan.from.y;
      drawArrow(ctx, cx + dx * tile * .66, cy + dy * tile * .66, tile * .95, dx, dy, '#ff8d80', .27);
    }
    if (plan.kind&&['fox','owl','wolf','falcon','badger','bear'].includes(plan.kind)) drawWoodlandPredator(ctx,cx,cy,tile,plan,state.snakes.find(s=>s.id===plan.id)?.facing);
    else if (plan.kind==='raccoon'||!plan.kind&&isSnake(state)) drawRaccoon(ctx, cx, cy, tile, plan, options.time ?? 0, options.reducedMotion ?? true, state.snakes.find(s => s.id === plan.id)?.facing);
    else drawSnake(ctx, cx, cy, tile, plan, options.time ?? 0, options.reducedMotion ?? true, state.snakes.find(s => s.id === plan.id)?.facing);
  }
  for (const plan of preyPlans) {
    if (!visibleAnimal(state,state.prey?.find(p=>p.id===plan.id)??plan.from,visible)) continue;
    const cx = left + (plan.from.x - cameraX + .5) * tile, cy = top + (plan.from.y - cameraY + .5) * tile;
    if (plan.kind === 'beetle') { if(['hedgehog','badger'].includes(state.species??'')&&drawSprite('hedgehog-beetle',ctx,cx,cy,tile*.6,false,state.beetles.find(b=>b.id===plan.id)?.facing))continue; drawBeetle(ctx, cx, cy, tile, state.beetles.find(b => b.id === plan.id)?.facing); continue; }
    if (plan.to) { const dx = plan.to.x - plan.from.x, dy = plan.to.y - plan.from.y; drawArrow(ctx, cx + dx * tile * .66, cy + dy * tile * .66, tile * .95, dx, dy, '#8fc8fa', .27); }
    if(plan.kind==='owl')drawOwl(ctx,cx,cy,tile*.75,false,state.prey?.find(p=>p.id===plan.id)?.facing);
    else if(plan.kind==='fox')drawFox(ctx,cx,cy,tile*.75,false,state.prey?.find(p=>p.id===plan.id)?.facing);
    else if(plan.kind==='bobcat')drawBobcat(ctx,cx,cy,tile*.75,false,state.prey?.find(p=>p.id===plan.id)?.facing);
    else if(plan.kind==='raccoon')drawPlayerRaccoon(ctx,cx,cy,tile*.75,false,state.prey?.find(p=>p.id===plan.id)?.facing);
    else if(plan.kind==='deer')drawDeer(ctx,cx,cy,tile*.75,false,state.prey?.find(p=>p.id===plan.id)?.facing);
    else if(plan.kind==='moose')drawMoose(ctx,cx,cy,tile*.75,false,state.prey?.find(p=>p.id===plan.id)?.facing);
    else if(plan.kind==='hedgehog')drawHedgehog(ctx,cx,cy,tile*.7,false,state.prey?.find(p=>p.id===plan.id)?.facing,curled(state.prey!.find(p=>p.id===plan.id)!,state.turn));
    else if(plan.kind==='rabbit')drawRabbit(ctx,cx,cy,tile*.65,false,state.prey?.find(p=>p.id===plan.id)?.facing);
    else if (plan.kind === 'squirrel') drawSquirrel(ctx,cx,cy-(state.prey?.find(p=>p.id===plan.id)?.climbed ? tile*.15 : 0),tile*.65,false,state.prey?.find(p=>p.id===plan.id)?.facing);
    else if (plan.kind === 'snake') drawPlayerSnake(ctx,cx,cy,tile*.65,false,state.prey?.find(p=>p.id===plan.id)?.facing);
    else if (plan.kind === 'mouse') drawMouse(ctx, cx, cy, tile * CREATURE_SCALE.mousePrey, false, state.prey?.find(p => p.id === plan.id)?.facing);
    else drawLizard(ctx, cx, cy, tile * CREATURE_SCALE.lizardPrey, state.prey?.find(p => p.id === plan.id)?.facing);
    if(plan.kind==='squirrel'&&state.prey?.find(p=>p.id===plan.id)?.climbed)drawClimbedIndicator(ctx,cx,cy,tile);
    awareness(ctx, cx, cy, tile, plan.seesPlayer, '#c0ddf5', true);
  }
  for(const plan of planCompetitors(state,plans)){
    const animal=state.competitors!.find(p=>p.id===plan.id)!;
    if(!visibleAnimal(state,animal,visible))continue;
    const cx=left+(animal.x-cameraX+.5)*tile,cy=top+(animal.y-cameraY+.5)*tile;
    if(plan.to){const dx=Math.sign((plan.path[0]??plan.to).x-animal.x),dy=Math.sign((plan.path[0]??plan.to).y-animal.y);drawArrow(ctx,cx+dx*tile*.66,cy+dy*tile*.66,tile*.95,dx,dy,'#8fc8fa',.27);}
    const raised=animal.climbed||animal.kind==='bobcat'&&tileAt(level,animal)==='rock';
    const draw=animal.kind==='wolf'?drawWolf:animal.kind==='bear'?drawBear:animal.kind==='hedgehog'?drawHedgehog:animal.kind==='badger'?drawBadger:animal.kind==='moose'?drawMoose:animal.kind==='mouse'?drawMouse:animal.kind==='snake'?drawPlayerSnake:animal.kind==='squirrel'?drawSquirrel:animal.kind==='rabbit'?drawRabbit:animal.kind==='deer'?drawDeer:animal.kind==='bobcat'?drawBobcat:animal.kind==='fox'?drawFox:animal.kind==='owl'?drawOwl:drawPlayerRaccoon;
    draw(ctx,cx,cy-(raised?tile*.15:0),tile*.8,false,animal.facing,curled(animal,state.turn));
    // Intentionally no awareness mark or role badge; only the established refuge bar.
    if(raised)drawClimbedIndicator(ctx,cx,cy,tile);
  }
  // Explicit stun-only exception to stationary animals having no pause glyph.
  for(const a of [...state.snakes,...state.prey??[],...state.beetles,...state.competitors??[]]){
    if(!stunned(a,state.turn)||!visibleAnimal(state,a,visible))continue;
    const x=left+(a.x-cameraX+.72)*tile,y=top+(a.y-cameraY+.12)*tile;
    ctx.fillStyle='#172c27';ctx.fillRect(x-tile*.04,y-tile*.03,tile*.25,tile*.28);
    ctx.fillStyle='#f5df9f';ctx.fillRect(x,y,tile*.06,tile*.21);ctx.fillRect(x+tile*.11,y,tile*.06,tile*.21);
  }
  for(const p of rustles(state)){
    const x=left+(p.x-cameraX)*tile,y=top+(p.y-cameraY)*tile;
    ctx.strokeStyle='#d7bb73';ctx.lineWidth=1.5;ctx.setLineDash([3,3]);
    ctx.strokeRect(x+3,y+3,tile-6,tile-6);ctx.setLineDash([]);
    ctx.beginPath();
    for(const offset of [.35,.5,.65]){ctx.moveTo(x+tile*offset,y+tile*.65);ctx.quadraticCurveTo(x+tile*(offset-.12),y+tile*.45,x+tile*(offset+.06),y+tile*.35);}
    ctx.stroke();
  }
  for (const p of state.heard??[]) {
    const hx=left+(p.x-cameraX+.5)*tile,hy=top+(p.y-cameraY+.5)*tile;
    ctx.strokeStyle='#e3cc88'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(hx,hy,tile*.24,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#f6e7b2';ctx.font='bold '+tile*.3+'px sans-serif';ctx.textAlign='center';ctx.fillText('?',hx,hy+tile*.1);
  }
  ctx.restore();
  const mx = left + (state.mouse.x - cameraX + .5) * tile, my = top + (state.mouse.y - cameraY + .5) * tile;
  ctx.strokeStyle = state.species==='wolf'?'#c0ddf5':state.hidden ? '#accd86' : '#f5e8c7'; ctx.lineWidth = 1.8;
  ctx.setLineDash(state.hidden ? [3, 4] : []);
  ctx.beginPath(); ctx.roundRect(mx - tile * .44, my - tile * .44, tile * .88, tile * .88, 8); ctx.stroke(); ctx.setLineDash([]);
  if(state.species==='wolf')drawWolf(ctx,mx,my,tile,false,state.facing);
  else if(state.species==='bear')drawBear(ctx,mx,my,tile,false,state.facing);
  else if(state.species==='hedgehog')drawHedgehog(ctx,mx,my,tile,false,state.facing,(state.curlUntil??-1)>=state.turn);
  else if(state.species==='badger')drawBadger(ctx,mx,my,tile,false,state.facing);
  else if(state.species==='moose')drawMoose(ctx,mx,my,tile,false,state.facing);
  else if (isSquirrel(state)) {
    drawSquirrel(ctx,mx,my+(state.climbed ? -tile*.15 : tile*.10),tile*.86,false,state.facing);
    if (state.climbed) drawClimbedIndicator(ctx,mx,my,tile);
  }
  else if(isDeer(state))drawDeer(ctx,mx,my,tile,false,state.facing);
  else if(isBobcat(state)){
    const raised=onRock(state,level);drawBobcat(ctx,mx,my-(raised?tile*.15:0),tile*.9,false,state.facing);
    if(raised)drawClimbedIndicator(ctx,mx,my,tile);
  }
  else if (isRabbit(state)) drawRabbit(ctx,mx,my,tile,false,state.facing);
  else if (isRaccoon(state)) {
    drawPlayerRaccoon(ctx,mx,my-(state.climbed?tile*.15:0),tile,false,state.facing);
    if(state.climbed)drawClimbedIndicator(ctx,mx,my,tile);
  }
  else if (isFox(state)) drawFox(ctx,mx,my,tile,state.hidden,state.facing);
  else if (isFalcon(state)) drawFalcon(ctx,mx,my,tile,false,state.facing);
  else if (isOwl(state)) drawOwl(ctx,mx,my,tile,false,state.facing);
  else if (isSnake(state)) drawPlayerSnake(ctx, mx, my, tile * CREATURE_SCALE.snakePlayer, state.hidden, state.facing);
  else drawMouse(ctx, mx, my, tile * CREATURE_SCALE.mousePlayer, state.hidden, state.facing);
  return view;
}
export function drawNest(canvas: HTMLCanvasElement, complete: boolean, species: Species = 'mouse'): void {
  const animal = species==='falcon'?drawFalcon:species==='wolf'?drawWolf:species==='bear'?drawBear:species==='hedgehog'?drawHedgehog:species==='badger'?drawBadger:species==='moose'?drawMoose:species==='deer'?drawDeer:species==='bobcat'?drawBobcat:species === 'raccoon' ? drawPlayerRaccoon : species === 'rabbit' ? drawRabbit : species === 'fox' ? drawFox : species === 'owl' ? drawOwl : species === 'squirrel' ? drawSquirrel : species === 'snake' ? drawPlayerSnake : drawMouse;
  const dinner = species==='falcon'?drawMouse:species==='wolf'?drawRabbit:species==='hedgehog'||species==='badger'?drawThicketBeetle:species==='moose'?(ctx:CanvasRenderingContext2D,x:number,y:number,s:number)=>drawForage(ctx,x,y,s,'leaves'):species==='deer'?(ctx:CanvasRenderingContext2D,x:number,y:number,s:number)=>drawForage(ctx,x,y,s,'leaves'):species==='bobcat'?drawMouse:species === 'rabbit' ? (ctx:CanvasRenderingContext2D,x:number,y:number,s:number)=>drawForage(ctx,x,y,s) : species === 'owl' ? drawMouse : species === 'squirrel' ? drawAcorn : species === 'snake' ? drawEgg : drawBerry;
  const ctx = canvas.getContext('2d')!;
  canvas.width = 900; canvas.height = 390;
  ctx.clearRect(0, 0, 900, 390);
  ctx.save(); ctx.scale(2, 2);
  ellipse(ctx, 225, 155, 158, 23, '#1b332c');
  ctx.strokeStyle = '#536c45'; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath(); ctx.moveTo(70 + i * 8, 150); ctx.quadraticCurveTo(25 + i * 13, 85, 70 + i * 6, 35 + (i % 3) * 12); ctx.stroke();
    ellipse(ctx, 55 + i * 9, 90 + (i % 3) * 9, 14, 5, i % 2 ? '#78905c' : '#536c45', -.7);
    ctx.beginPath(); ctx.moveTo(350 + i * 5, 155); ctx.quadraticCurveTo(390 + i * 4, 80, 360 + i * 7, 40); ctx.stroke();
    ellipse(ctx, 365 + i * 6, 80 + (i % 3) * 14, 13, 5, '#78905c', .7);
  }
  if (complete) {
    ellipse(ctx, 265, 130, 75, 38, '#766045');
    ellipse(ctx, 265, 126, 63, 30, '#342f25');
    animal(ctx, 240, 121, 60, false, 'left'); animal(ctx, 273, 128, 50, false, 'left'); animal(ctx, 300, 116, 47, false, 'left');
    ctx.strokeStyle = '#ae9567'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(265, 135 + i * 2, 70, 24 - i, 0, 0, Math.PI); ctx.stroke(); }
    animal(ctx, 160, 125, 100, false, 'right');
    dinner(ctx, 202, 153, 40); dinner(ctx, 221, 158, 34);
  } else {
    animal(ctx, 225, 115, 130);
    dinner(ctx, 295, 140, 70); dinner(ctx, 163, 145, 45);
    ellipse(ctx, 185, 169, 5, 9, '#edcd83', -.5);
  }
  ctx.restore();
}
