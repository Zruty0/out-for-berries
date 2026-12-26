import './style.css';
import { act, canHide, exitHint, key, levelOf, nearbyThreat, newGame, totalScore, visibleTiles } from './game/engine';
import { LEVELS } from './game/levels';
import { loadBest, loadRun, recordBest, SAVE_KEY, saveRun } from './game/storage';
import type { Store } from './game/storage';
import type { Action, GameState } from './game/types';
import { boardPoint, drawBoard, drawNest } from './render';
import type { BoardView } from './render';

const app = document.querySelector<HTMLDivElement>('#app')!;
const unavailableStore: Store = { getItem() { throw new Error('Storage blocked'); }, setItem() { throw new Error('Storage blocked'); }, removeItem() { throw new Error('Storage blocked'); } };
let storage: Store;
try { storage = window.localStorage; } catch { storage = unavailableStore; }
const loaded = loadRun(storage);
let state: GameState | null = loaded.state;
let warning = loaded.warning;
let saveConflict = false;
let best = loadBest(storage);
let screen: 'title' | 'run' = 'title';
let view: BoardView | null = null;
let resize: ResizeObserver | null = null;
let pointer: { id: number; x: number; y: number } | null = null;
const $ = <T extends HTMLElement>(selector: string): T => app.querySelector<T>(selector)!;
const escape = (text: string): string => text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));

function persist(): void {
  if (!state || saveConflict) return;
  if (!saveRun(storage, state)) warning = 'Saving is unavailable. Keep this tab open to preserve your trip.';
  if (state.status === 'won') best = recordBest(storage, state);
}
function dialogMarkup(): string {
  return `<dialog id="help" aria-labelledby="help-title">
    <div class="dialog-inner">
      <span class="eyebrow">Field notes</span><h2 id="help-title">Small paws. A big world.</h2>
      <p>Cross three woodland trails and bring dinner home. Step onto a <strong>gold arrow tile</strong> to leave each trail. There is no food requirement. The nest waits after the last trail.</p>
      <div class="legend">
        <span><i class="dot berry"></i>Berries <b>10</b></span><span><i class="dot seed"></i>Seeds <b>5</b></span>
        <span><i class="dot beetle"></i>Beetles <b>25</b></span><span><i class="dot snake"></i>Snakes <b>avoid!</b></span>
      </div>
      <p><strong>Move:</strong> swipe once, tap an adjacent square, or use the arrow buttons. On a keyboard, use arrows or WASD; Space waits and H hides. Every move, wait or hide advances one turn. There is no clock.</p>
      <p><strong>Hide:</strong> step into grass, then choose Hide. Wait to stay hidden; moving reveals you. A snake that saw where you hid can still find you. Break its line of sight first.</p>
      <p><strong>Look & listen:</strong> the mouse sees three squares away, with rocks blocking sight. Explored terrain stays dim; creatures beyond sight are not shown. A rustle warns of nearby snakes—even beyond sight.</p>
      <p><strong>Getting caught:</strong> retry this trail from the start. Its food and points reset; completed trails stay safe. Your best score records finished trips on this browser.</p>
      <p class="muted">Silent by design. Progress saves after each turn on this browser; it does not sync between devices.</p>
      <button class="primary wide" data-action="close-help">Back to the woodland</button>
    </div>
  </dialog>
  <dialog id="confirm" aria-labelledby="confirm-title"><div class="dialog-inner">
    <h2 id="confirm-title">Start a fresh trip?</h2><p>Your current trip will be replaced. Your best finished score stays.</p>
    <div class="button-row"><button data-action="cancel-new">Keep this trip</button><button class="primary" data-action="confirm-new">Start fresh</button></div>
  </div></dialog>`;
}
function shell(body: string, playing = false): void {
  resize?.disconnect(); resize = null; pointer = null; view = null;
  app.innerHTML = `<div class="app-shell ${playing ? 'is-playing' : ''}">
    <header class="masthead">
      <button class="wordmark" data-action="home" aria-label="Out for Berries home"><span class="brand-berry" aria-hidden="true">●</span> Out for Berries</button>
      <button class="help-button" data-action="help" aria-label="How to play">?</button>
    </header>
    <main id="main" class="${playing ? 'play-screen' : 'story-screen'}">${body}</main>
    <div class="storage-warning" role="status" ${warning ? '' : 'hidden'}><span id="storage-warning-text">${escape(warning)}</span><button data-action="reload" ${saveConflict ? '' : 'hidden'}>Reload saved trip</button></div>
    ${dialogMarkup()}
  </div>`;
}
function renderTitle(): void {
  const resume = !!state;
  shell(`<section class="title-card">
    <span class="eyebrow">A woodland errand</span>
    <h1>Out for<br><em>Berries</em></h1>
    <p class="tagline">Little mouths. Big wilderness.</p>
    <canvas class="story-art" id="story-art" role="img" aria-label="A little wood mouse among berries and woodland leaves"></canvas>
    <p class="intro-copy">Take the long way home.<br>Just remember who’s waiting.</p>
    <div class="title-actions">
      ${resume ? `<button class="primary wide" data-action="resume">${state!.status === 'won' ? 'View homecoming' : 'Continue trip'} <span aria-hidden="true">→</span></button>
      <button class="quiet wide" data-action="new">Start a new trip</button>` : '<button class="primary wide" data-action="new">Out we go <span aria-hidden="true">→</span></button>'}
    </div>
    <div class="title-meta"><span>3 trails · turn-based · no rush</span>${best > 0 ? `<span>Best homecoming <strong>${best}</strong></span>` : ''}</div>
    <span class="prototype-label">First forage · prototype 0.1</span>
  </section>`);
  drawNest($('#story-art'), false);
}
function renderPlaying(): void {
  shell(`<section class="trail-head">
    <div><span class="eyebrow" id="trail-number"></span><h1 id="trail-name"></h1></div>
    <div class="exit-compass"><span>Exit</span><strong id="exit-direction"></strong></div>
  </section>
  <div class="run-stats"><span>Foraged <strong id="score"></strong></span><span id="cover"></span><span>Turn <strong id="turn"></strong></span></div>
  <div class="board-wrap">
    <canvas id="board" tabindex="0" role="img" aria-label="Woodland map" aria-describedby="observations"></canvas>
    <span class="board-caption" aria-hidden="true">Swipe to step · tap a neighbor</span>
  </div>
  <p id="observations" class="sr-only"></p>
  <div class="trail-message"><p id="message" role="status" aria-live="polite"></p><span id="threat"></span></div>
  <section class="controls" aria-label="Mouse controls">
    <div class="dpad">
      <button class="north" data-action="north" aria-label="Move north">↑</button>
      <button class="west" data-action="west" aria-label="Move west">←</button>
      <span class="dpad-center" aria-hidden="true">✦</span>
      <button class="east" data-action="east" aria-label="Move east">→</button>
      <button class="south" data-action="south" aria-label="Move south">↓</button>
    </div>
    <div class="abilities"><button id="hide" data-action="hide">Hide <small>In grass only</small></button><button data-action="wait">Wait <small>Let a turn pass</small></button></div>
  </section>`, true);
  updatePlaying();
  const canvas = $<HTMLCanvasElement>('#board');
  resize = new ResizeObserver(() => { if (state && screen === 'run' && state.status === 'playing') view = drawBoard(canvas, state); });
  resize.observe(canvas);
}
function updatePlaying(): void {
  if (!state) return;
  const level = levelOf(state);
  $('#trail-number').textContent = 'Trail ' + (state.levelIndex + 1) + ' / ' + LEVELS.length;
  $('#trail-name').textContent = level.name;
  $('#score').textContent = String(totalScore(state));
  $('#turn').textContent = String(state.turn);
  $('#exit-direction').textContent = exitHint(state);
  $('#cover').textContent = state.hidden ? '◌ Hidden' : canHide(state) ? '⌁ In grass' : 'In the open';
  $('#message').textContent = state.message;
  const threat = $('#threat');
  threat.textContent = nearbyThreat(state) ? '⚠ A rustle nearby. Tread carefully.' : 'The woodland moves only when you do.';
  threat.classList.toggle('danger', nearbyThreat(state));
  const hide = $<HTMLButtonElement>('#hide');
  hide.disabled = !canHide(state);
  hide.setAttribute('aria-pressed', String(state.hidden));
  hide.innerHTML = state.hidden ? 'Stay hidden <small>Keep your cover</small>' : 'Hide <small>In grass only</small>';
  const canvas = $<HTMLCanvasElement>('#board');
  canvas.setAttribute('aria-label', `Woodland map. Mouse at column ${state.mouse.x + 1}, row ${state.mouse.y + 1}. ${state.hidden ? 'Hidden.' : ''}`);
  const visible = visibleTiles(state);
  const details = [...state.food.map(f => ({ ...f, label: f.kind })), ...state.beetles.map(b => ({ ...b, label: 'beetle' })), ...state.snakes.map(s => ({ ...s, label: 'snake' }))].filter(p => visible.has(key(p))).map(p => p.label + ' at column ' + (p.x + 1) + ', row ' + (p.y + 1));
  $('#observations').textContent = 'Visible: ' + (details.join('; ') || 'no food or animals') + '. Exit lies ' + exitHint(state) + '.';
  view = drawBoard(canvas, state);
  const warningEl = $('.storage-warning');
  $('#storage-warning-text').textContent = warning; warningEl.hidden = !warning;
}
function renderBetween(): void {
  const level = levelOf(state!);
  shell(`<section class="chapter-card">
    <span class="eyebrow">Trail ${state!.levelIndex + 1} of ${LEVELS.length} crossed</span>
    <div class="trail-glyph" aria-hidden="true">↟</div>
    <h1>A little closer.</h1>
    <p>${escape(level.name)} is behind you.<br>Your satchel is a little heavier.</p>
    <div class="journey-dots" aria-label="${state!.levelIndex + 1} trails completed">${LEVELS.map((_, i) => `<span class="${i <= state!.levelIndex ? 'done' : ''}"></span>`).join('')}</div>
    <p class="muted">Next: ${escape(LEVELS[state!.levelIndex + 1].name)}<br>No nest yet. There’s more woodland ahead.</p>
    <button class="primary wide" data-action="continue">On to the next trail →</button>
  </section>`);
}
function renderCaught(): void {
  shell(`<section class="chapter-card">
    <span class="eyebrow">A close encounter</span><div class="trail-glyph danger" aria-hidden="true">!</div>
    <h1>Caught in the open.</h1>
    <p>The snake found you.<br>Let’s try that trail another way.</p>
    <div class="note-card"><strong>A little field wisdom</strong><p>Break a snake’s line of sight before hiding. If it saw you enter the grass, it knows where to look.</p></div>
    <p class="muted">Retry resets this trail’s food and points.<br>Your completed trails stay safe.</p>
    <button class="primary wide" data-action="retry">Try this trail again →</button>
  </section>`);
}
function renderWon(): void {
  const s = state!;
  const food = s.completed.reduce((sum, r) => ({ berry: sum.berry + r.food.berry, seed: sum.seed + r.food.seed, beetle: sum.beetle + r.food.beetle }), { berry: 0, seed: 0, beetle: 0 });
  shell(`<section class="homecoming">
    <span class="eyebrow">The end of a very small adventure</span>
    <h1>Home, at last.</h1><p class="tagline">They heard you coming.</p>
    <canvas id="story-art" class="story-art" role="img" aria-label="A mouse returns to its babies in a cozy nest with dinner"></canvas>
    <div class="final-score"><span>Dinner is served</span><strong data-testid="final-score">${totalScore(s)}</strong><span>foraging points</span></div>
    <div class="food-receipt"><span>${food.berry} berries</span><span>${food.seed} seed piles</span><span>${food.beetle} beetles</span></div>
    <p class="best-score">Best homecoming <strong>${best}</strong></p>
    <button class="primary wide" data-action="new">Another trip? →</button>
    <div class="credits"><p>For the little mouths waiting at home.</p><p>Out for Berries · an original woodland game<br>Inspired by Animal Quest (Alive Software, 1991).</p><p>Thanks for taking the long way home.</p></div>
  </section>`);
  drawNest($('#story-art'), true);
}
function render(): void {
  if (screen === 'title' || !state) renderTitle();
  else if (state.status === 'playing') renderPlaying();
  else if (state.status === 'between') renderBetween();
  else if (state.status === 'caught') renderCaught();
  else renderWon();
}
function perform(action: Action): void {
  if (!state || saveConflict || screen !== 'run' || app.querySelector('dialog[open]')) return;
  const before = state.status, result = act(state, action);
  if (!result.accepted) return;
  state = result.state; persist();
  if (before === 'playing' && state.status === 'playing') updatePlaying();
  else { render(); focusHeading(); }
}
function focusHeading(): void {
  const heading = app.querySelector<HTMLElement>('h1');
  if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
}
function startFresh(): void { if (saveConflict) { window.location.reload(); return; } state = newGame(); screen = 'run'; warning = ''; persist(); render(); focusHeading(); }
const moves: Record<string, [number, number]> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };

app.addEventListener('click', event => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-action]');
  if (!button || button.disabled) return;
  const action = button.dataset.action!;
  if (moves[action]) { const [dx, dy] = moves[action]; perform({ type: 'move', dx, dy }); }
  else if (action === 'hide' || action === 'wait' || action === 'continue' || action === 'retry') perform({ type: action });
  else if (action === 'help') $<HTMLDialogElement>('#help').showModal();
  else if (action === 'close-help') $<HTMLDialogElement>('#help').close();
  else if (action === 'home') { screen = 'title'; render(); focusHeading(); }
  else if (action === 'resume') { screen = 'run'; if (state?.status === 'won') persist(); render(); focusHeading(); }
  else if (action === 'new') {
    if (state && state.status !== 'won') $<HTMLDialogElement>('#confirm').showModal();
    else startFresh();
  } else if (action === 'cancel-new') $<HTMLDialogElement>('#confirm').close();
  else if (action === 'confirm-new') startFresh();
  else if (action === 'reload') window.location.reload();
});
document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || screen !== 'run' || state?.status !== 'playing' || app.querySelector('dialog[open]')) return;
  const direction: Record<string, string> = { ArrowUp: 'north', ArrowDown: 'south', ArrowLeft: 'west', ArrowRight: 'east', w: 'north', s: 'south', a: 'west', d: 'east' };
  const d = direction[event.key] ?? direction[event.key.toLowerCase()];
  if (d) { event.preventDefault(); if (!event.repeat) { const [dx, dy] = moves[d]; perform({ type: 'move', dx, dy }); } }
  else if ((event.key === ' ' || event.key.toLowerCase() === 'h') && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault(); if (!event.repeat) perform({ type: event.key === ' ' ? 'wait' : 'hide' });
  }
});
app.addEventListener('pointerdown', event => {
  if (!(event.target instanceof HTMLCanvasElement) || event.target.id !== 'board' || !event.isPrimary || event.button !== 0 || app.querySelector('dialog[open]')) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  event.target.setPointerCapture(event.pointerId);
});
app.addEventListener('pointercancel', () => { pointer = null; });
app.addEventListener('pointerup', event => {
  if (!pointer || pointer.id !== event.pointerId || !state || !view) return;
  const start = pointer; pointer = null;
  const dx = event.clientX - start.x, dy = event.clientY - start.y;
  if (Math.hypot(dx, dy) >= 20) {
    perform({ type: 'move', dx: Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0, dy: Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy) });
  } else if (Math.hypot(dx, dy) <= 10) {
    const canvas = $<HTMLCanvasElement>('#board'), rect = canvas.getBoundingClientRect();
    const p = boardPoint(view, event.clientX - rect.left, event.clientY - rect.top);
    if (p) perform({ type: 'move', dx: p.x - state.mouse.x, dy: p.y - state.mouse.y });
  }
});
// Another tab may update the save. Do not silently overwrite an active trip.
window.addEventListener('storage', event => {
  if (event.key === SAVE_KEY || event.key === null) {
    saveConflict = true;
    warning = 'Another tab changed this trip. Play is paused to protect its progress.';
    const el = app.querySelector<HTMLElement>('.storage-warning');
    if (el) {
      el.hidden = false;
      $('#storage-warning-text').textContent = warning;
      $<HTMLButtonElement>('[data-action="reload"]').hidden = false;
    }
  }
});
render();
