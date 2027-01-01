import type { Store } from './game/storage';
import type { Species } from './game/types';
import type { DirectReply, DirectRequest } from './game/prepare-trip';
import { MAX_TRIP_LEVEL } from './game/generated';
import {FALCON_ENERGY_VERSION} from './game/falcon-energy';

import { DATA_PREFIX } from './game/progress-epoch';
export const DIRECT_HISTORY_KEY = DATA_PREFIX+'direct-history:v2';
export interface DirectWorker {
  onmessage: ((event: MessageEvent<DirectReply>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(request: DirectRequest): void;
  terminate(): void;
}
type History = Record<string, number[]>;
const uint = (n: number): boolean => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;

/** On-demand worker, no pre-screened stock or background difficulty simulations. */
export class FreshTrips {
  private memory: History = {};
  private storedRaw: string | null | undefined;
  private worker: DirectWorker | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private ready: { id: string; seeds: number[] } | null = null;
  private token = 0;
  private deterministic = false;
  peek(species:Species,difficulty:number):number[]|null { return this.ready?.id===species+':'+difficulty?[...this.ready.seeds]:null; }
  error = '';
  onchange: () => void = () => {};
  constructor(private storage: Store, private makeWorker: () => DirectWorker) {}
  private history(): History {
    try {
      const raw = this.storage.getItem(DIRECT_HISTORY_KEY);
      if (raw !== this.storedRaw) {
        this.storedRaw = raw;
        if (raw && raw.length <= 2_000_000) {
          const parsed = JSON.parse(raw) as History;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Object.keys(parsed).length <= MAX_TRIP_LEVEL * 9
            && Object.entries(parsed).every(([key, seeds]) => /^(mouse|snake|squirrel|fox|owl|rabbit|raccoon|deer|bobcat|hedgehog|badger|moose|wolf|bear|falcon):[1-9][0-9]?$/.test(key)
              && Number(key.split(':')[1]) <= MAX_TRIP_LEVEL && Array.isArray(seeds) && seeds.length <= 10000
              && seeds.every(uint) && new Set(seeds).size === seeds.length)) this.memory = parsed;
        }
      }
    } catch { /* Session history survives blocked storage and malformed old records. */ }
    return this.memory;
  }
  private save(): void {
    try { const raw = JSON.stringify(this.memory); this.storage.setItem(DIRECT_HISTORY_KEY, raw); this.storedRaw = raw; }
    catch { /* Do not re-read unchanged stale disk data over session history. */ }
  }
  stop(): void {
    this.token++; this.worker?.terminate(); this.worker = null; this.ready = null;
    if (this.timer !== null) clearTimeout(this.timer); this.timer = null;
  }
  take(species: Species, difficulty: number): number[] | null {
    const id = species + ':' + difficulty;
    if (this.ready?.id !== id) return null;
    const seeds = this.ready.seeds, history = this.history(), used = history[id] ?? [];
    this.ready = null;
    if (seeds.some(seed => used.includes(seed)) || used.length > 9997) {
      this.error = 'Fresh trails could not be verified. Try again.'; return null;
    }
    history[id] = [...used, ...seeds]; this.save();
    return seeds;
  }
  start(species: Species, difficulty: number, baseSeed?:number,pinnedSeeds?:number[]): void {
    this.stop(); this.error = ''; this.deterministic=baseSeed!==undefined;
    if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > MAX_TRIP_LEVEL) {
      this.error = 'This level is unavailable.'; this.onchange(); return;
    }
    const id = species + ':' + difficulty, used = this.deterministic?[]:this.history()[id] ?? [];
    if (used.length > 9997) { this.error = 'Trail history is full. Your current trip is safe.'; this.onchange(); return; }
    const token = this.token;
    const fail = (message: string): void => {
      if (token !== this.token) return;
      this.stop(); this.error = message; this.onchange();
    };
    try {
      const worker = this.makeWorker(); this.worker = worker;
      worker.onerror = event => { event.preventDefault(); fail('Fresh trails could not be prepared. Try again.'); };
      worker.onmessage = ({ data }) => {
        if (token !== this.token) return;
        if (data?.type === 'error') { fail(data.message); return; }
        if (data?.type !== 'ready' || !Array.isArray(data.seeds) || data.seeds.length !== 3
          || !data.seeds.every(uint) || new Set(data.seeds).size !== 3
          || species==='falcon'&&data.profile!==FALCON_ENERGY_VERSION
          || pinnedSeeds&&JSON.stringify(data.seeds)!==JSON.stringify(pinnedSeeds)
          || !this.deterministic && data.seeds.some(seed => (this.history()[id] ?? []).includes(seed))) {
          fail('Fresh trails could not be verified. Try again.'); return;
        }
        this.stop(); this.ready = { id, seeds: [...data.seeds] }; this.onchange();
      };
      this.timer = setTimeout(() => fail('Preparing this trip took too long. Try again.'), 30000);
      worker.postMessage({ species, difficulty, baseSeed: baseSeed ?? crypto.getRandomValues(new Uint32Array(1))[0], exclude: [...used],...(pinnedSeeds?{pinnedSeeds:[...pinnedSeeds]}:{}) });
    } catch { fail('This browser could not start trail generation. Try again.'); }
  }
}
