import type { Store } from './game/storage';
import type { Species } from './game/types';
import { TRAIL_PRESETS } from './game/trail-presets';
import type { GenerationReply, GenerationRequest } from './generation.worker';

import { DATA_PREFIX } from './game/progress-epoch';
export const POOL_KEY = DATA_PREFIX+'trails:v1';
interface Stock { ready: number[]; used: number[] }
type Pool = Record<string, Stock>;
export interface TrailWorker {
  onmessage: ((event: MessageEvent<GenerationReply>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(request: GenerationRequest): void; terminate(): void;
}
export class TrailPool {
  private memory: Pool = {};
  private storedRaw: string | null | undefined;
  private worker: TrailWorker | null = null;
  private active: string | null = null;
  private token = 0;
  error = '';
  candidates = 0;
  onchange: () => void = () => {};
  constructor(private storage: Store, private makeWorker: () => TrailWorker) {}
  private read(): Pool {
    try {
      const raw = this.storage.getItem(POOL_KEY);
      if (raw !== this.storedRaw) {
        this.storedRaw = raw;
        if (!raw || raw.length > 2000000) return this.memory;
        const parsed = JSON.parse(raw) as Pool;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Object.keys(parsed).length <= 10
          && Object.entries(parsed).every(([k, p]) => /^(mouse|snake):[1-5]$/.test(k) && p
            && ['ready', 'used'].every(field => Array.isArray(p[field as keyof Stock]) && p[field as keyof Stock].length <= 10000
              && p[field as keyof Stock].every(n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff))
            && p.ready.length <= 6 && new Set([...p.ready, ...p.used]).size === p.ready.length + p.used.length)) this.memory = parsed;
      }
    } catch { /* Session stock still works when storage is unavailable. */ }
    return this.memory;
  }
  private stock(species: Species, difficulty: number): Stock {
    const pool = this.read(), id = species + ':' + difficulty;
    if (!pool[id]) {
      const preset = TRAIL_PRESETS.find(p => p.species === species && p.difficulty === difficulty);
      if (!preset) throw Error('Unknown difficulty');
      const ready = [...preset.seeds];
      // Random order only; every starter seed has already been measured and certified.
      for (let i = ready.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ready[i], ready[j]] = [ready[j], ready[i]]; }
      pool[id] = { ready, used: [] };
    }
    return pool[id];
  }
  private save(): void { try { const raw = JSON.stringify(this.memory); this.storage.setItem(POOL_KEY, raw); this.storedRaw = raw; } catch { /* Keep session stock without re-reading stale disk data. */ } }
  available(species: Species, difficulty: number): number { return this.stock(species, difficulty).ready.length; }
  take(species: Species, difficulty: number): number[] | null {
    const stock = this.stock(species, difficulty);
    if (stock.ready.length < 3 || stock.used.length > 9997) return null;
    const seeds = stock.ready.splice(0, 3); stock.used.push(...seeds); this.save(); return seeds;
  }
  stop(): void { this.token++; this.worker?.terminate(); this.worker = null; this.active = null; }
  warm(species: Species, difficulty: number): void {
    const id = species + ':' + difficulty;
    if (this.worker && this.active === id) return;
    this.stop(); this.error = ''; this.candidates = 0;
    const stock = this.stock(species, difficulty); this.save();
    if (stock.ready.length >= 3) return;
    if (stock.used.length >= 9990) { this.error = 'Trail history is full. Your current trip is safe.'; this.onchange(); return; }
    const token = this.token;
    try {
      const worker = this.makeWorker(); this.worker = worker; this.active = id;
      const request = (): void => {
        const latest = this.stock(species, difficulty);
        const baseSeed = crypto.getRandomValues(new Uint32Array(1))[0];
        worker.postMessage({ species, difficulty, baseSeed, exclude: [...latest.used, ...latest.ready] });
      };
      const fail = (message: string): void => { if (token !== this.token) return; this.stop(); this.error = message; this.onchange(); };
      worker.onerror = event => { event.preventDefault(); fail('Fresh trails could not be prepared. Try again.'); };
      worker.onmessage = ({ data }) => {
        if (token !== this.token) return;
        if (data.type === 'error') { fail(data.message); return; }
        if (data.type === 'progress') { this.candidates = data.candidates; this.onchange(); return; }
        const latest = this.stock(species, difficulty);
        if (!Number.isInteger(data.seed) || data.seed < 0 || data.seed > 0xffffffff || latest.used.includes(data.seed) || latest.ready.includes(data.seed)) {
          fail('A fresh trail could not be verified. Try again.'); return;
        }
        latest.ready.push(data.seed); this.save();
        if (latest.ready.length >= 3) this.stop();
        this.onchange();
        if (token === this.token && this.worker) request();
      };
      request();
    } catch { this.stop(); this.error = 'This browser could not start trail generation. Try again.'; this.onchange(); }
  }
}
