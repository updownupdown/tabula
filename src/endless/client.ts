/**
 * Endless puzzles for the app: a ready puzzle is kept for every level the
 * player has looked at, so starting one is instant. Puzzles are made in
 * workers: one for a puzzle the player is waiting on, one that fills the
 * ready shelf in the background.
 */
import type { Fresh } from './make';

const READY_KEY = 'tabula:endless-ready';
type Shelf = Record<string, Record<number, Fresh>>;

function readShelf(): Shelf {
  try { return JSON.parse(localStorage.getItem(READY_KEY) || '{}') as Shelf; } catch { return {}; }
}
function writeShelf(s: Shelf) {
  try { localStorage.setItem(READY_KEY, JSON.stringify(s)); } catch { /* full or private: make on demand instead */ }
}

interface Job { type: string; grade: number; quick: boolean; resolve: (f: Fresh) => void; reject: (e: unknown) => void }

/** One worker and its queue. */
function lane() {
  let w: Worker | null = null;
  let busy: (Job & { id: number }) | null = null;
  const queue: Job[] = [];
  let nextId = 1;
  const pump = () => {
    if (busy || !queue.length) return;
    w ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (ev: MessageEvent<{ id: number; fresh?: Fresh; error?: string }>) => {
      const job = busy;
      if (!job || ev.data.id !== job.id) return;
      busy = null;
      if (ev.data.fresh) job.resolve(ev.data.fresh); else job.reject(new Error(ev.data.error));
      pump();
    };
    w.onerror = (e) => { const job = busy; busy = null; w?.terminate(); w = null; job?.reject(e); pump(); };
    const job = { ...queue.shift()!, id: nextId++ };
    busy = job;
    w.postMessage({ id: job.id, type: job.type, grade: job.grade, quick: job.quick, seed: Math.floor(Math.random() * 2_000_000_000) });
  };
  const pending = new Map<string, Promise<Fresh>>();
  return {
    run(type: string, grade: number, quick: boolean) {
      const job = new Promise<Fresh>((resolve, reject) => { queue.push({ type, grade, quick, resolve, reject }); pump(); });
      const k = `${type}/${grade}`;
      pending.set(k, job);
      const done = () => { if (pending.get(k) === job) pending.delete(k); };
      job.then(done, done);
      return job;
    },
    /** The job for this level already queued or running here, if any. */
    pending: (type: string, grade: number) => pending.get(`${type}/${grade}`),
  };
}

const now = lane();
const later = lane();

/** A ready puzzle for this level, if one is on the shelf (taking it off). */
export function takeReady(type: string, grade: number): Fresh | null {
  const s = readShelf();
  const f = s[type]?.[grade];
  if (!f) return null;
  delete s[type][grade];
  writeShelf(s);
  return f;
}

export const hasReady = (type: string, grade: number) => !!readShelf()[type]?.[grade];

/** Keep a made puzzle for this level's next start (unless one is already waiting). */
export const shelve = (type: string, grade: number, f: Fresh) => {
  const s = readShelf();
  (s[type] ??= {})[grade] ??= f;
  writeShelf(s);
};

/**
 * Make a puzzle the player is waiting for, using the level's quicker board
 * settings. If the background is already making one for this level, the
 * first of the two to finish is used and the other is kept for next time.
 */
export function makeNow(type: string, grade: number): Promise<Fresh> {
  const mine = now.run(type, grade, true);
  const bg = later.pending(type, grade);
  if (!bg) return mine;
  let taken = false;
  const first = (f: Fresh) => { if (taken) { shelve(type, grade, f); return null; } taken = true; return f; };
  return new Promise<Fresh>((resolve, reject) => {
    let fails = 0;
    const fail = (e: unknown) => { if (++fails === 2) reject(e); };
    for (const job of [mine, bg]) job.then((f) => {
      const g = first(f);
      if (!g) return;
      // The background shelves what it makes (it was asked first): this one is being played, so take it back off.
      if (job === bg) { const s = readShelf(); if (s[type]?.[grade]?.seed === f.seed) { delete s[type][grade]; writeShelf(s); } }
      resolve(g);
    }, fail);
  });
}

/** Fill the shelf for these levels in the background (any board settings). */
export function prepare(type: string, grades: number[]) {
  for (const g of grades) {
    if (hasReady(type, g) || later.pending(type, g)) continue;
    later.run(type, g, false).then((f) => shelve(type, g, f), () => { /* try again next time the level is opened */ });
  }
}
