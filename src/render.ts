import { key, levelOf, passable, planSnakes, tileAt, visibleTiles } from './game/engine';
import type { SnakePlan } from './game/engine';
import type { GameState } from './game/types';
import { boardLayout } from './view';
import type { BoardView } from './view';
const C = { ground: '#334d3b', grass: '#416544', rock: '#23382f', unknown: '#172c27', ink: '#e9e9ce', berry: '#e79ba7', seed: '#edcd83', mouse: '#ddd1b6', snake: '#ed8d80' };

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, rotation = 0): void {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2); ctx.fill();
}
export function drawMouse(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, hidden = false): void {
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
function drawBerry(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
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
function drawSnake(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, plan: SnakePlan, time: number, reducedMotion: boolean): void {
  // Gentle breathing glow, never a flashing alarm. Geometry and turns stay unchanged.
  const pulse = reducedMotion ? .5 : (.5 + Math.sin(time / 420) * .5);
  const wiggle = reducedMotion ? 0 : Math.sin(time / 350) * s * .025;
  ctx.fillStyle = 'rgba(225,86,76,' + (.11 + pulse * .08) + ')';
  ctx.strokeStyle = 'rgba(242,136,119,' + (.55 + pulse * .3) + ')'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x - s * .45, y - s * .45, s * .9, s * .9, s * .15); ctx.fill(); ctx.stroke();
  ctx.lineCap = 'round'; ctx.lineWidth = s * .14; ctx.strokeStyle = C.snake;
  ctx.beginPath(); ctx.moveTo(x - s * .26, y + s * .18 + wiggle);
  ctx.bezierCurveTo(x + s * .28, y + s * .3, x - s * .35, y - s * .13, x + s * .15, y - s * .13); ctx.stroke();
  ellipse(ctx, x + s * .19, y - s * .13, s * .13, s * .095, '#f3b19b');
  ellipse(ctx, x + s * .22, y - s * .17, s * .022, s * .022, '#302321');
  ctx.fillStyle = '#ffe3d6'; ctx.font = 'bold ' + Math.max(9, s * .3) + 'px sans-serif';
  ctx.textAlign = 'center'; ctx.fillText(plan.seesMouse ? '!' : '?', x - s * .27, y - s * .19);
  if (plan.resting || plan.spotting) {
    ctx.fillStyle = '#f3baaa'; ctx.fillRect(x + s * .22, y + s * .23, s * .035, s * .12);
    ctx.fillRect(x + s * .29, y + s * .23, s * .035, s * .12);
  }
}
function drawBeetle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.lineWidth = s * .035; ctx.strokeStyle = '#dac49c';
  for (const n of [-1, 0, 1]) {
    ctx.beginPath(); ctx.moveTo(x - s * .18, y + n * s * .1); ctx.lineTo(x + s * .18, y + n * s * .1); ctx.stroke();
  }
  ellipse(ctx, x, y, s * .115, s * .17, '#b7ac76');
  ctx.strokeStyle = '#334d3b'; ctx.beginPath(); ctx.moveTo(x, y - s * .13); ctx.lineTo(x, y + s * .13); ctx.stroke();
  ellipse(ctx, x, y - s * .18, s * .07, s * .06, '#d7c591');
}
export function drawBoard(canvas: HTMLCanvasElement, state: GameState, options: { zoom?: number; time?: number; reducedMotion?: boolean; plans?: SnakePlan[] } = {}): BoardView {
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
  const view = boardLayout(w, h, level, state.mouse, options.zoom);
  const { tile, cols, rows, cameraX, cameraY, left, top } = view;
  const plans = options.plans ?? planSnakes(state);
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
          ellipse(ctx, cx, cy, tile * .33, tile * .29, '#3d5143', .2);
          ellipse(ctx, cx - tile * .06, cy - tile * .08, tile * .22, tile * .14, '#4c6050', -.3);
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
        if (lit && Math.abs(dx) + Math.abs(dy) === 1) {
          const open = passable(level, p);
          ctx.fillStyle = open ? 'rgba(239,239,198,.10)' : 'rgba(239,239,198,.025)';
          ctx.beginPath(); ctx.roundRect(x + 2, y + 2, tile - 4, tile - 4, 4); ctx.fill();
          drawArrow(ctx, cx, cy, tile, dx, dy, '#f2efd1', open ? .32 : .12);
        }
        if (lit) {
          const food = state.food.find(f => f.x === p.x && f.y === p.y);
          if (food?.kind === 'berry') drawBerry(ctx, cx, cy, tile);
          if (food?.kind === 'seed') {
            ellipse(ctx, cx - tile * .08, cy + tile * .03, tile * .07, tile * .13, C.seed, -.5);
            ellipse(ctx, cx + tile * .09, cy - tile * .05, tile * .07, tile * .13, '#d8b76e', .5);
          }
          if (state.beetles.some(b => b.x === p.x && b.y === p.y)) drawBeetle(ctx, cx, cy, tile);
        }
      } else {
        ctx.fillStyle = '#254036'; ctx.beginPath(); ctx.arc(cx, cy, 1.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }
  // Only visible snakes get overlays. Lost-sight and rest turns never get a move arrow.
  ctx.save(); ctx.beginPath(); ctx.rect(left, top, cols * tile, rows * tile); ctx.clip();
  for (const plan of plans) {
    if (!visible.has(key(plan.from))) continue;
    const cx = left + (plan.from.x - cameraX + .5) * tile, cy = top + (plan.from.y - cameraY + .5) * tile;
    if (plan.seesMouse && plan.to) {
      const dx = plan.to.x - plan.from.x, dy = plan.to.y - plan.from.y;
      drawArrow(ctx, cx + dx * tile * .66, cy + dy * tile * .66, tile * .95, dx, dy, '#ff8d80', .42);
    }
    drawSnake(ctx, cx, cy, tile, plan, options.time ?? 0, options.reducedMotion ?? true);
  }
  ctx.restore();
  const mx = left + (state.mouse.x - cameraX + .5) * tile, my = top + (state.mouse.y - cameraY + .5) * tile;
  ctx.strokeStyle = state.hidden ? '#accd86' : '#f5e8c7'; ctx.lineWidth = 1.8;
  ctx.setLineDash(state.hidden ? [3, 4] : []);
  ctx.beginPath(); ctx.roundRect(mx - tile * .44, my - tile * .44, tile * .88, tile * .88, 8); ctx.stroke(); ctx.setLineDash([]);
  drawMouse(ctx, mx, my, tile, state.hidden);
  return view;
}
export function drawNest(canvas: HTMLCanvasElement, complete: boolean): void {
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
    drawMouse(ctx, 240, 121, 60); drawMouse(ctx, 273, 128, 50); drawMouse(ctx, 300, 116, 47);
    ctx.strokeStyle = '#ae9567'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(265, 135 + i * 2, 70, 24 - i, 0, 0, Math.PI); ctx.stroke(); }
    drawMouse(ctx, 160, 125, 100);
    drawBerry(ctx, 202, 153, 40); drawBerry(ctx, 221, 158, 34);
  } else {
    drawMouse(ctx, 225, 115, 130);
    drawBerry(ctx, 295, 140, 70); drawBerry(ctx, 163, 145, 45);
    ellipse(ctx, 185, 169, 5, 9, '#edcd83', -.5);
  }
  ctx.restore();
}
