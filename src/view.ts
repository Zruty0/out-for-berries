import type { Level, Point } from './game/types';
import { SIGHT } from './game/engine';

export interface BoardView { tile: number; left: number; top: number; cameraX: number; cameraY: number; cols: number; rows: number }
export const MIN_ZOOM = .4;
export const MAX_ZOOM = 2.5;
export const clampZoom = (zoom: number): number => Number.isFinite(zoom) ? Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom)) : 1;

/** At Fit, the entire animal sight diameter fits BOTH dimensions, not just the width. */
export function boardLayout(width: number, height: number, level: Level, mouse: Point, zoom = 1, sight = SIGHT): BoardView {
  const w = Math.max(1, width), h = Math.max(1, height);
  const base = Math.min(62, w / (sight * 2 + 1), h / (sight * 2 + 1));
  const tile = Math.max(12, Math.min(128, base * clampZoom(zoom)));
  const cols = Math.min(level.width, Math.max(1, Math.floor(w / tile + 1e-6)));
  const rows = Math.min(level.height, Math.max(1, Math.floor(h / tile + 1e-6)));
  return {
    tile, cols, rows, left: (w - cols * tile) / 2, top: (h - rows * tile) / 2,
    cameraX: Math.max(0, Math.min(level.width - cols, mouse.x - Math.floor(cols / 2))),
    cameraY: Math.max(0, Math.min(level.height - rows, mouse.y - Math.floor(rows / 2))),
  };
}
export function boardPoint(view: BoardView, x: number, y: number): Point | null {
  const cx = Math.floor((x - view.left) / view.tile), cy = Math.floor((y - view.top) / view.tile);
  if (cx < 0 || cy < 0 || cx >= view.cols || cy >= view.rows) return null;
  return { x: view.cameraX + cx, y: view.cameraY + cy };
}
/** Far taps are one step on the same row/column. Never diagonal or auto-walking. */
export function tapDirection(mouse: Point, target: Point): { dx: number; dy: number } | null {
  const dx = target.x - mouse.x, dy = target.y - mouse.y;
  if ((!dx && !dy) || (dx !== 0 && dy !== 0)) return null;
  return { dx: Math.sign(dx), dy: Math.sign(dy) };
}
export function swipeDirection(dx: number, dy: number): { dx: number; dy: number } | null {
  if (Math.hypot(dx, dy) < 20) return null;
  if (Math.abs(dx) >= Math.abs(dy) * 1.4) return { dx: Math.sign(dx), dy: 0 };
  if (Math.abs(dy) >= Math.abs(dx) * 1.4) return { dx: 0, dy: Math.sign(dy) };
  return null;
}

interface Finger { start: Point; current: Point }
export type GestureEnd = { type: 'tap'; point: Point } | { type: 'swipe'; dx: number; dy: number } | null;
/** Once a gesture has multiple fingers or is cancelled, NO remaining finger can turn it into a move. */
export class MapGesture {
  private fingers = new Map<number, Finger>();
  private multi = false;
  private pinch: { distance: number; zoom: number } | null = null;
  get active(): boolean { return this.fingers.size > 0; }
  has(id: number): boolean { return this.fingers.has(id); }
  clear(): void { this.fingers.clear(); this.multi = false; this.pinch = null; }
  down(id: number, p: Point, zoom: number): void {
    if (this.fingers.has(id)) return;
    if (!this.active) { this.multi = false; this.pinch = null; }
    this.fingers.set(id, { start: { ...p }, current: { ...p } });
    if (this.fingers.size >= 2) this.multi = true;
    if (this.fingers.size === 2) {
      const [a, b] = [...this.fingers.values()];
      this.pinch = { distance: Math.max(1, Math.hypot(a.current.x - b.current.x, a.current.y - b.current.y)), zoom };
    } else if (this.fingers.size > 2) this.pinch = null;
  }
  move(id: number, p: Point): number | null {
    const finger = this.fingers.get(id);
    if (!finger) return null;
    finger.current = { ...p };
    if (this.fingers.size !== 2 || !this.pinch) return null;
    const [a, b] = [...this.fingers.values()];
    return clampZoom(this.pinch.zoom * Math.hypot(a.current.x - b.current.x, a.current.y - b.current.y) / this.pinch.distance);
  }
  up(id: number, p: Point): GestureEnd {
    const finger = this.fingers.get(id);
    if (!finger) return null;
    this.fingers.delete(id);
    const suppress = this.multi;
    if (!this.active) this.clear();
    if (suppress) return null;
    const dx = p.x - finger.start.x, dy = p.y - finger.start.y;
    if (Math.hypot(dx, dy) <= 10) return { type: 'tap', point: p };
    const direction = swipeDirection(dx, dy);
    return direction ? { type: 'swipe', ...direction } : null;
  }
  cancel(id: number): void {
    if (!this.fingers.has(id)) return;
    this.fingers.delete(id); this.multi = true; this.pinch = null;
    if (!this.active) this.clear();
  }
}
