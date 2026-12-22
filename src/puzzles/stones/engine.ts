/**
 * Stones (Goishi Hiroi): pick up every stone, one at a time, from the marked
 * one. From where you are, go straight along the row or column to the next
 * stone still on the board; turn left or right or go on, but never turn back.
 *
 * Values are per cell: the order a stone was picked up in (the marked stone is
 * 1), or 0 while it lies on the board.
 */
import type { Deduction, Technique } from '../kit';

export interface StonesData {
  rows: number;
  cols: number;
  /** Cells holding a stone. */
  cells: number[];
  start: number;
}
export interface Stones extends StonesData { stone: Uint8Array }

export const load = (d: StonesData): Stones => {
  const stone = new Uint8Array(d.rows * d.cols);
  for (const i of d.cells) stone[i] = 1;
  return { ...d, stone };
};
export const startState = (p: Stones) => { const v = new Uint8Array(p.rows * p.cols); v[p.start] = 1; return v; };

const DR = [0, 1, 0, -1], DC = [1, 0, -1, 0];

/** The next stone from cell i in direction d, or -1. */
export function ahead(p: Stones, on: ArrayLike<number>, i: number, d: number) {
  let r = Math.floor(i / p.cols), c = i % p.cols;
  for (;;) {
    r += DR[d]; c += DC[d];
    if (r < 0 || c < 0 || r >= p.rows || c >= p.cols) return -1;
    if (on[r * p.cols + c]) return r * p.cols + c;
  }
}
export const dirOf = (p: Stones, a: number, b: number) => {
  const dr = Math.floor(b / p.cols) - Math.floor(a / p.cols);
  return dr > 0 ? 1 : dr < 0 ? 3 : b > a ? 0 : 2;
};

/** Where the player stands: the pick-up order so far, the last direction, the stones left. */
export function position(p: Stones, v: ArrayLike<number>) {
  const path: number[] = [];
  for (const i of p.cells) if (v[i]) path[v[i] - 1] = i;
  const on = p.stone.slice();
  for (const i of path) if (i !== undefined) on[i] = 0;
  const at = path[path.length - 1];
  const dir = path.length > 1 ? dirOf(p, path[path.length - 2], at) : -1;
  return { path, on, at, dir, left: p.cells.length - path.length };
}
/** Stones that can be picked up next. */
export function options(p: Stones, on: ArrayLike<number>, at: number, dir: number) {
  const out: { to: number; dir: number }[] = [];
  for (let d = 0; d < 4; d++) {
    if (dir >= 0 && d === (dir + 2) % 4) continue;
    const to = ahead(p, on, at, d);
    if (to >= 0) out.push({ to, dir: d });
  }
  return out;
}

export const TECHNIQUES: Technique[] = [
  { id: 'only-way', name: 'Only way on', tier: 1, summary: 'There is just one stone you can reach without turning back.' },
  { id: 'cut-off', name: 'Left behind', tier: 2, summary: 'Taking the other stone would leave some stone with no way to it, or two stones that could each only come last.' },
  { id: 'dead-end', name: 'Dead end', tier: 3, summary: 'The other stone leads along a single forced route that runs out before every stone is picked up.' },
  { id: 'look-ahead', name: 'Look ahead', tier: 4, summary: 'Follow the other stone a few turns on. Every branch runs out before the board is clear.' },
  { id: 'long-look', name: 'Long look ahead', tier: 5, summary: 'The other way only fails a long way on, after many branches.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));
/** How many positions a look ahead may visit before it counts as long. */
const SHORT = 14, LONG = 4000;

/** A stone nobody can reach any more, or two that both have to be last. at is the current position. */
function stranded(p: Stones, on: Uint8Array, at: number, left: number) {
  if (left < 2) return false;
  let last = 0;
  for (const i of p.cells) {
    if (!on[i]) continue;
    // Lines this stone shares with others: it needs one to arrive and one to leave, or be last.
    let links = 0;
    for (let d = 0; d < 4; d++) { const j = ahead(p, on, i, d); if (j >= 0) links++; }
    const near = Math.floor(i / p.cols) === Math.floor(at / p.cols) || i % p.cols === at % p.cols;
    if (!links) return true;
    if (links === 1 && !near && ++last > 1) return true;
  }
  return false;
}

/**
 * Show that going on from here can't clear the board. Returns the positions
 * visited and whether the route ever branched, or null if it can (or gave up).
 */
function refute(p: Stones, on0: Uint8Array, at0: number, dir0: number, left0: number): { nodes: number; branched: boolean } | null {
  const on = on0.slice();
  let nodes = 0, branched = false, open = false;
  const go = (at: number, dir: number, left: number): void => {
    if (open) return;
    if (!left || ++nodes > LONG) { open = true; return; }
    if (stranded(p, on, at, left)) return;
    const o = options(p, on, at, dir);
    if (o.length > 1) branched = true;
    for (const x of o) { on[x.to] = 0; go(x.to, x.dir, left - 1); on[x.to] = 1; }
  };
  go(at0, dir0, left0);
  return open ? null : { nodes, branched };
}

export function deductions(p: Stones, v: ArrayLike<number>): Deduction[] {
  const s = position(p, v);
  if (!s.left || s.at === undefined) return [];
  const o = options(p, s.on, s.at, s.dir);
  const found = (to: number, technique: string, focus: number[]): Deduction[] => [{ technique, set: [{ i: to, v: s.path.length + 1 }], focus: [s.at, ...focus] }];
  if (o.length === 1) return found(o[0].to, 'only-way', []);
  let why = 'only-way';
  const fine: number[] = [], out: number[] = [];
  for (const x of o) {
    const on = s.on.slice();
    on[x.to] = 0;
    let t: string | null = null;
    if (s.left > 1 && (stranded(p, on, x.to, s.left - 1) || !options(p, on, x.to, x.dir).length)) t = 'cut-off';
    else {
      const r = refute(p, on, x.to, x.dir, s.left - 1);
      if (r) t = !r.branched ? 'dead-end' : r.nodes <= SHORT ? 'look-ahead' : 'long-look';
    }
    if (!t) fine.push(x.to);
    else { out.push(x.to); if (TIER[t] > TIER[why]) why = t; }
  }
  return fine.length === 1 ? found(fine[0], why, out) : [];
}

export function grade(p: Stones): { tier: number; steps: number; hard: number; guesses: number } {
  const v = startState(p);
  let tier = 1, hard = 0, guesses = 0;
  for (let k = 1; k < p.cells.length; k++) {
    const d = deductions(p, v)[0];
    if (!d) return { tier: 0, steps: k, hard, guesses };
    const t = TIER[d.technique];
    if (t > 1) hard++;
    if (t === 5) guesses++;
    tier = Math.max(tier, t);
    v[d.set[0].i] = d.set[0].v;
  }
  return { tier, steps: p.cells.length, hard, guesses };
}

/** Whole pick-up orders, up to limit; -1 if it gave up. */
export function solve(p: Stones, limit = 2, maxNodes = 300000): { count: number; first?: number[] } {
  const on = p.stone.slice(), path = [p.start], n = p.cells.length;
  let count = 0, nodes = 0, first: number[] | undefined;
  const go = (at: number, dir: number) => {
    if (++nodes > maxNodes) return;
    if (path.length === n) {
      count++;
      if (!first) { first = new Array(p.rows * p.cols).fill(0); path.forEach((c, k) => { first![c] = k + 1; }); }
      return;
    }
    for (const x of options(p, on, at, dir)) {
      on[x.to] = 0; path.push(x.to);
      go(x.to, x.dir);
      path.pop(); on[x.to] = 1;
      if (count >= limit || nodes > maxNodes) return;
    }
  };
  on[p.start] = 0;
  go(p.start, -1);
  return { count: nodes > maxNodes && count < limit ? -1 : count, first };
}
export const isSolved = (p: Stones, v: ArrayLike<number>) => {
  const s = position(p, v);
  if (s.left || s.path[0] !== p.start) return false;
  const on = p.stone.slice();
  on[p.start] = 0;
  let dir = -1;
  for (let k = 1; k < s.path.length; k++) {
    const x = options(p, on, s.path[k - 1], dir).find((q) => q.to === s.path[k]);
    if (!x) return false;
    on[x.to] = 0; dir = x.dir;
  }
  return true;
};
